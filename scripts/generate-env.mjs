import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const target = resolve(root, ".env");
const template = resolve(root, ".env.example");

if (existsSync(target)) {
	console.log(".env already exists; leaving it untouched.");
	process.exit(0);
}

const secret = () => randomBytes(24).toString("hex");
const content = readFileSync(template, "utf8")
	.replace("WEBHOOK_SECRET_QRIS=replace-with-a-random-secret", `WEBHOOK_SECRET_QRIS=${secret()}`)
	.replace("WEBHOOK_SECRET_VA=replace-with-a-random-secret", `WEBHOOK_SECRET_VA=${secret()}`)
	.replace("WEBHOOK_SECRET_EWALLET=replace-with-a-random-secret", `WEBHOOK_SECRET_EWALLET=${secret()}`);

writeFileSync(target, content);
console.log("Wrote .env with fresh local webhook secrets.");
