import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { ENV_KEY, loadConfig, secretsFrom } from "@lr/api";
import { createLogger, LOG_LEVEL, RUNTIME_ENV, SERVICE } from "@lr/shared";
import { runSeed } from "../seed";

const ROOT = resolve(import.meta.dirname, "..", "..", "..");
const ENV_FILE = resolve(ROOT, ".env");
const SNAPSHOT = resolve(ROOT, ".data", "demo.tar");
const SEED_EVENT = { DONE: "simulator.seed_done", STARTED: "simulator.seed_started" } as const;

const main = async (): Promise<void> => {
	if (existsSync(ENV_FILE)) {
		process.loadEnvFile(ENV_FILE);
	}
	const config = loadConfig(process.env);
	const logger = createLogger({
		service: SERVICE.SIMULATOR,
		env: RUNTIME_ENV.DEVELOPMENT,
		level: LOG_LEVEL.INFO,
	});
	const quiet = createLogger({
		service: SERVICE.SIMULATOR,
		env: RUNTIME_ENV.DEVELOPMENT,
		level: LOG_LEVEL.ERROR,
	});
	const started = Date.now();
	logger.info(SEED_EVENT.STARTED, {});
	const result = await runSeed(
		secretsFrom(
			config[ENV_KEY.WEBHOOK_SECRET_QRIS],
			config[ENV_KEY.WEBHOOK_SECRET_VA],
			config[ENV_KEY.WEBHOOK_SECRET_EWALLET],
		),
		quiet,
	);
	const snapshot = await result.database.snapshot();
	mkdirSync(dirname(SNAPSHOT), { recursive: true });
	writeFileSync(SNAPSHOT, Buffer.from(await snapshot.arrayBuffer()));
	await result.database.close();
	logger.info(SEED_EVENT.DONE, {
		payments: result.payments,
		deliveries: result.deliveries,
		steps: result.steps,
		snapshot: SNAPSHOT,
		seconds: Math.round((Date.now() - started) / 1000),
	});
};

void main();
