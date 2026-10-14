import { defineConfig } from "vitest/config";

const SERVER_PACKAGES = "{contracts,shared,ledger,payments,reconciliation,reports,simulator,api}";

export default defineConfig({
	test: {
		projects: [
			{
				test: {
					name: "server",
					environment: "node",
					include: [`${SERVER_PACKAGES}/src/**/*.test.ts`],
					testTimeout: 60_000,
					hookTimeout: 120_000,
				},
			},
			"web/vite.config.ts",
		],
	},
});
