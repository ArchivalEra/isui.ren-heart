import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const deviceArg = process.argv.find((arg) => arg.startsWith("--device="));
const device = deviceArg?.split("=")[1] === "mobile" ? "mobile" : "desktop";
const skipBuild = process.argv.includes("--no-build");
const npmCmd = process.platform === "win32" ? "npm.cmd" : "npm";
const webUiDir = path.resolve(import.meta.dirname, "../..");
const previewUrl = "http://127.0.0.1:4173/heart/";

function resolveChromePath() {
	if (process.env.CHROME_PATH && fs.existsSync(process.env.CHROME_PATH)) {
		return process.env.CHROME_PATH;
	}
	for (const candidate of ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"]) {
		if (fs.existsSync(candidate)) return candidate;
	}
	return undefined;
}

function run(args, env = {}) {
	return new Promise((resolve, reject) => {
		const child = spawn(npmCmd, args, {
			cwd: webUiDir,
			env: { ...process.env, ...env },
			stdio: "inherit",
		});
		child.on("error", reject);
		child.on("exit", (code, signal) => {
			if (signal) reject(new Error(`Command terminated by ${signal}`));
			else if (code === 0) resolve();
			else reject(new Error(`Command exited with code ${code}`));
		});
	});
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
			// not ready yet
		}
		await new Promise((r) => setTimeout(r, 200));
	}
	throw new Error(`Server failed to respond at ${url} within ${timeoutMs}ms`);
}

let previewProcess = null;

try {
	if (!skipBuild) {
		console.log("[lighthouse] Building web-ui for audit...");
		await run(["run", "build"]);
	}

	previewProcess = spawn(
		npmCmd,
		["exec", "--", "vite", "preview", "--host", "127.0.0.1", "--port", "4173", "--strictPort"],
		{
			cwd: webUiDir,
			stdio: "ignore",
		},
	);

	await waitForServer(previewUrl);
	console.log(`[lighthouse] Preview ready at ${previewUrl}. Running LHCI (${device})...`);

	const chromePath = resolveChromePath();
	const tmpDir =
		process.env.TMPDIR && process.env.TMPDIR.length <= 40
			? process.env.TMPDIR
			: "/tmp";
	await run(["exec", "--", "lhci", "autorun", "--config=lighthouserc.cjs"], {
		LH_DEVICE: device,
		TMPDIR: tmpDir,
		...(chromePath ? { CHROME_PATH: chromePath } : {}),
	});
} catch (error) {
	console.error(error instanceof Error ? error.message : error);
	process.exitCode = 1;
} finally {
	if (previewProcess) {
		previewProcess.kill();
	}
}
