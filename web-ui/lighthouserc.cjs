const fs = require("node:fs");

const device = process.env.LH_DEVICE === "mobile" ? "mobile" : "desktop";

function resolveChromePath() {
	if (process.env.CHROME_PATH && fs.existsSync(process.env.CHROME_PATH)) {
		return process.env.CHROME_PATH;
	}
	for (const candidate of ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"]) {
		if (fs.existsSync(candidate)) return candidate;
	}
	return undefined;
}

const chromePath = resolveChromePath();

module.exports = {
	ci: {
		collect: {
			url: ["http://127.0.0.1:4173/heart/"],
			numberOfRuns: 3,
			...(chromePath ? { chromePath } : {}),
			settings: {
				...(device === "desktop" ? { preset: "desktop" } : {}),
				onlyCategories: ["performance", "accessibility", "best-practices", "seo"],
				throttlingMethod: "simulate",
				formFactor: device,
				pauseAfterLoadMs: 1000,
				networkQuietThresholdMs: 1000,
				maxWaitForFcp: 15000,
				puppeteerScript: "./scripts/lighthouse/prepare.cjs",
				chromeFlags: "--headless=new --no-sandbox --disable-dev-shm-usage",
			},
		},
		assert: {
			assertions: {
				"categories:accessibility": ["error", { minScore: 0.8 }],
				"categories:seo": ["error", { minScore: 0.8 }],
				"categories:best-practices": ["warn", { minScore: 0.7 }],
				"categories:performance": ["warn", { minScore: 0.5 }],
				"cumulative-layout-shift": ["error", { maxNumericValue: 0.1 }],
			},
		},
		upload: {
			target: "filesystem",
			outputDir: "./artifacts/lighthouse",
		},
	},
};
