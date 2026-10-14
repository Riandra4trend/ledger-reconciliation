import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import type { Plugin, PreviewServer, ViteDevServer } from "vite";
import { defineConfig } from "vitest/config";

const root = resolve(import.meta.dirname, "..");
const version: string = JSON.parse(readFileSync(resolve(root, "package.json"), "utf8")).version;
const API_TARGET = process.env.API_URL ?? "http://127.0.0.1:8787";

const HEALTH_PATH = "/health";
const HEALTH_BODY = JSON.stringify({ status: "ok", service: "web", version });
const JSON_TYPE = "application/json";
const CONTENT_TYPE = "content-type";

const serveHealth = (server: ViteDevServer | PreviewServer): void => {
	server.middlewares.use(HEALTH_PATH, (_request, response): void => {
		response.setHeader(CONTENT_TYPE, JSON_TYPE);
		response.end(HEALTH_BODY);
	});
};

const healthPlugin = (): Plugin => ({
	name: "web-health",
	configureServer: serveHealth,
	configurePreviewServer: serveHealth,
});

export default defineConfig({
	plugins: [react(), tailwindcss(), healthPlugin()],
	define: {
		__APP_VERSION__: JSON.stringify(version),
	},
	server: {
		port: 5173,
		proxy: {
			"/api": API_TARGET,
			"/webhooks": API_TARGET,
		},
	},
	build: {
		outDir: "dist",
		emptyOutDir: true,
		rolldownOptions: {
			output: {
				codeSplitting: {
					groups: [
						{ name: "react", test: /node_modules[/](react|react-dom|react-router|scheduler)[/]/ },
						{ name: "vendor", test: /node_modules/ },
					],
				},
			},
		},
	},
	test: {
		name: "web",
		environment: "jsdom",
		include: ["src/**/*.test.{ts,tsx}"],
		css: false,
	},
});
