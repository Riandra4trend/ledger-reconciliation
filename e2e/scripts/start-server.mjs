import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..", "..");
const snapshot = resolve(root, ".data", "demo.tar");
const server = resolve(root, "api", "dist", "server.mjs");
const web = resolve(root, "web", "dist");

const missing = [
	[server, "npm run build"],
	[web, "npm run build"],
	[snapshot, "npm run seed"],
].filter(([path]) => !existsSync(path));

if (missing.length > 0) {
	console.error(`Run first: ${[...new Set(missing.map(([, command]) => command))].join(" and ")}`);
	process.exit(1);
}

const secret = () => randomBytes(24).toString("hex");

const child = spawn(process.execPath, [server], {
	cwd: root,
	stdio: "inherit",
	env: {
		...process.env,
		NODE_ENV: "production",
		HOST: "127.0.0.1",
		PORT: process.env.E2E_PORT ?? "8788",
		LOG_LEVEL: "warn",
		DATABASE_SNAPSHOT: snapshot,
		DEMO_NOW: "2026-10-13T02:00:00.000Z",
		WEB_DIST_DIR: web,
		WEBHOOK_SECRET_QRIS: secret(),
		WEBHOOK_SECRET_VA: secret(),
		WEBHOOK_SECRET_EWALLET: secret(),
	},
});

const stop = () => child.kill();
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
child.on("exit", (code) => process.exit(code ?? 0));
