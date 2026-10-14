import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { serve } from "@hono/node-server";
import { createLogger, SERVICE, systemClock, type TClock } from "@lr/shared";
import type { TDatabaseOptions } from "@lr/shared/db";
import { A } from "@mobily/ts-belt";
import { createApp } from "./app";
import { ENV_KEY, loadConfig, logLevelOf, type TApiConfig } from "./config";
import { API_COPY, API_LOG_EVENT } from "./copy";
import { createRelayer, DEMO_TEAM, openAppDatabase, secretsFrom, type TApiDeps } from "./deps";

const ENV_FILE = ".env";
const DEFAULT_WEB_DIST = "web/dist";
const EXIT_OK = 0;
const RELAY_INTERVAL_MS = 2_000;
const SIGNALS: ReadonlyArray<NodeJS.Signals> = ["SIGINT", "SIGTERM"];

const loadEnvFile = (): void => {
	const file = resolve(process.cwd(), ENV_FILE);
	if (existsSync(file)) {
		process.loadEnvFile(file);
	}
};

export const shiftedClock = (anchor: Date, bootedAt: number): TClock => ({
	now: (): Date => new Date(anchor.getTime() + (Date.now() - bootedAt)),
});

const clockFor = (config: TApiConfig): TClock => {
	const anchor = config[ENV_KEY.DEMO_NOW];
	return anchor === undefined ? systemClock : shiftedClock(new Date(anchor), Date.now());
};

const databaseOptions = (config: TApiConfig): TDatabaseOptions => {
	const snapshot = config[ENV_KEY.DATABASE_SNAPSHOT];
	const dataDir = config[ENV_KEY.DATABASE_DIR];
	return {
		...(dataDir === undefined ? {} : { dataDir }),
		...(snapshot === undefined || !existsSync(snapshot)
			? {}
			: { snapshot: new Blob([readFileSync(snapshot)]) }),
	};
};

const main = async (): Promise<void> => {
	loadEnvFile();
	const config = loadConfig(process.env);
	const logger = createLogger({
		service: SERVICE.API,
		env: config[ENV_KEY.NODE_ENV],
		level: logLevelOf(config),
	});
	const clock = clockFor(config);
	const database = await openAppDatabase(databaseOptions(config));
	const deps: TApiDeps = {
		database,
		clock,
		logger,
		secrets: secretsFrom(
			config[ENV_KEY.WEBHOOK_SECRET_QRIS],
			config[ENV_KEY.WEBHOOK_SECRET_VA],
			config[ENV_KEY.WEBHOOK_SECRET_EWALLET],
		),
		toleranceSeconds: config[ENV_KEY.WEBHOOK_TOLERANCE_SECONDS],
		relayer: createRelayer(database, clock, logger),
		company: API_COPY.COMPANY,
		team: DEMO_TEAM,
	};
	const webDistDir = resolve(config[ENV_KEY.WEB_DIST_DIR] ?? DEFAULT_WEB_DIST);
	const app = createApp(deps, existsSync(webDistDir) ? { webDistDir } : {});
	const timer = setInterval(deps.relayer.kick, RELAY_INTERVAL_MS);
	const server = serve(
		{ fetch: app.fetch, port: config[ENV_KEY.PORT], hostname: config[ENV_KEY.HOST] },
		(info): void => {
			logger.info(API_LOG_EVENT.SERVER_STARTED, {
				port: info.port,
				host: config[ENV_KEY.HOST],
				web: existsSync(webDistDir),
			});
		},
	);
	const stop = async (): Promise<void> => {
		logger.info(API_LOG_EVENT.SERVER_STOPPING, {});
		clearInterval(timer);
		server.close();
		await database.close();
		process.exit(EXIT_OK);
	};
	A.forEach(SIGNALS, (signal: NodeJS.Signals): void => {
		process.once(signal, (): void => {
			void stop();
		});
	});
};

void main();
