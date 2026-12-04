/**
 * Heart Performance Measurement Tool (adapted from Shirone P3 Observability)
 * Measures TTFB, DOMContentLoaded, FCP, LCP, CLS, and 1s rAF frame timing across desktop/mobile.
 */

import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { chromium } from "@playwright/test";

const TEST_TARGETS = [
	{ name: "Desktop", path: "/heart/", viewport: { width: 1440, height: 900 } },
	{ name: "Mobile", path: "/heart/", viewport: { width: 390, height: 844 } },
	{
		name: "Directory",
		path: "/heart/#directory",
		viewport: { width: 1440, height: 900 },
	},
];

const PREVIEW_PORT = 4173;
const BASE_URL = `http://127.0.0.1:${PREVIEW_PORT}`;

function resolveChromePath() {
	if (process.env.CHROME_PATH && fs.existsSync(process.env.CHROME_PATH)) {
		return process.env.CHROME_PATH;
	}
	for (const candidate of ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"]) {
		if (fs.existsSync(candidate)) return candidate;
	}
	return undefined;
}

async function waitForServer(url, timeoutMs = 20000) {
	const start = Date.now();
	while (Date.now() - start < timeoutMs) {
		try {
			const res = await fetch(url);
			if (res.ok || res.status === 200 || res.status === 304) {
				return true;
			}
		} catch {
			// retry
		}
		await new Promise((r) => setTimeout(r, 200));
	}
	throw new Error(`Server failed to respond at ${url} within ${timeoutMs}ms`);
}

async function measureTarget(browser, target) {
	const context = await browser.newContext({ viewport: target.viewport });
	const page = await context.newPage();

	await page.addInitScript(() => {
		window.__perf_lcp = 0;
		window.__perf_cls = 0;

		try {
			new PerformanceObserver((entryList) => {
				for (const entry of entryList.getEntries()) {
					window.__perf_lcp = entry.startTime;
				}
			}).observe({ type: "largest-contentful-paint", buffered: true });

			new PerformanceObserver((entryList) => {
				for (const entry of entryList.getEntries()) {
					if (!entry.hadRecentInput) {
						window.__perf_cls += entry.value;
					}
				}
			}).observe({ type: "layout-shift", buffered: true });
		} catch {
			// ignore
		}
	});

	const url = `${BASE_URL}${target.path}`;
	const start = Date.now();
	await page.goto(url, { waitUntil: "networkidle" });
	await page.waitForTimeout(500);

	const metrics = await page.evaluate(async () => {
		const nav = performance.getEntriesByType("navigation")[0] || {};
		const paint = performance.getEntriesByType("paint") || [];
		const fcp =
			paint.find((p) => p.name === "first-contentful-paint")?.startTime || 0;

		const canvas = document.querySelector("canvas");
		const canvasReady = Boolean(canvas && canvas.width > 0 && canvas.height > 0);

		const deltas = await new Promise((resolve) => {
			const samples = [];
			let last = performance.now();
			const until = last + 1000;
			function tick(now) {
				samples.push(now - last);
				last = now;
				if (now < until) {
					requestAnimationFrame(tick);
				} else {
					resolve(samples);
				}
			}
			requestAnimationFrame(tick);
		});

		const sorted = [...deltas].sort((a, b) => a - b);
		const avgDelta =
			deltas.length > 0
				? deltas.reduce((acc, v) => acc + v, 0) / deltas.length
				: 0;
		const fps = avgDelta > 0 ? 1000 / avgDelta : 0;
		const p95Ms =
			sorted.length > 0 ? sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))] : 0;

		return {
			ttfb: nav.responseStart || 0,
			domContentLoaded: nav.domContentLoadedEventEnd || 0,
			fcp,
			lcp: window.__perf_lcp || fcp,
			cls: Number((window.__perf_cls || 0).toFixed(4)),
			canvasReady,
			fps: Number(fps.toFixed(1)),
			frameP95Ms: Number(p95Ms.toFixed(1)),
		};
	});

	await context.close();
	return {
		name: target.name,
		path: target.path,
		durationMs: Date.now() - start,
		...metrics,
	};
}

async function main() {
	console.log("[perf:measure] Checking preview server...");
	let serverProcess = null;
	try {
		await fetch(`${BASE_URL}/heart/`);
	} catch {
		const npmCmd = process.platform === "win32" ? "npm.cmd" : "npm";
		serverProcess = spawn(
			npmCmd,
			["exec", "--", "vite", "preview", "--host", "127.0.0.1", "--port", String(PREVIEW_PORT), "--strictPort"],
			{
				cwd: path.resolve(import.meta.dirname, "../.."),
				stdio: "ignore",
			},
		);
		serverProcess.on("error", (error) => {
			console.error(`[perf:measure] Failed to start preview server: ${error.message}`);
			process.exit(1);
		});
	}

	try {
		await waitForServer(`${BASE_URL}/heart/`);
		const executablePath = resolveChromePath();
		const tmpDir =
			process.env.TMPDIR && process.env.TMPDIR.length <= 40
				? process.env.TMPDIR
				: "/tmp";
		const browser = await chromium.launch({
			...(executablePath ? { executablePath } : { channel: "chrome" }),
			headless: true,
			env: { ...process.env, TMPDIR: tmpDir },
			args: [
				"--no-sandbox",
				"--disable-dev-shm-usage",
				"--enable-webgl",
				"--use-gl=angle",
				"--use-angle=swiftshader-webgl",
			],
		});

		console.log(`[perf:measure] Measuring ${TEST_TARGETS.length} targets on ${BASE_URL}...`);
		const results = [];
		for (const target of TEST_TARGETS) {
			const res = await measureTarget(browser, target);
			results.push(res);
			console.log(
				`  ok ${res.name.padEnd(10)} | TTFB: ${res.ttfb.toFixed(1).padStart(5)}ms | FCP: ${res.fcp.toFixed(1).padStart(5)}ms | LCP: ${res.lcp.toFixed(1).padStart(5)}ms | CLS: ${res.cls.toFixed(4)} | FPS: ${String(res.fps).padStart(4)} (p95 ${res.frameP95Ms}ms) | canvas: ${res.canvasReady}`,
			);
		}

		await browser.close();
		console.log("[perf:measure] Measurement completed.");
	} finally {
		if (serverProcess) {
			serverProcess.kill();
		}
	}
}

main().catch((err) => {
	console.error(err);
	process.exit(1);
});
