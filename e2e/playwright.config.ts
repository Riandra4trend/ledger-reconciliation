import { defineConfig } from "@playwright/test";

const PORT = process.env.E2E_PORT ?? "8788";
const BASE_URL = `http://127.0.0.1:${PORT}`;

export default defineConfig({
	testDir: "./tests",
	fullyParallel: false,
	workers: 1,
	retries: 0,
	timeout: 90_000,
	reporter: [["list"]],
	use: {
		baseURL: BASE_URL,
		channel: "chrome",
		locale: "en-GB",
		timezoneId: "Asia/Jakarta",
		viewport: { width: 1440, height: 900 },
		deviceScaleFactor: 1,
		trace: "retain-on-failure",
	},
	projects: [
		{ name: "smoke", testMatch: /smoke\.spec\.ts/ },
		{ name: "screenshots", testMatch: /screenshots\.spec\.ts/ },
	],
	webServer: {
		command: "node scripts/start-server.mjs",
		url: `${BASE_URL}/health`,
		timeout: 120_000,
		reuseExistingServer: false,
		stdout: "ignore",
		stderr: "pipe",
	},
	expect: { timeout: 15_000 },
});
