import { LOG_LEVEL, RUNTIME_ENV } from "@lr/shared";
import { z } from "zod";

const LEVELS = [LOG_LEVEL.DEBUG, LOG_LEVEL.INFO, LOG_LEVEL.WARN, LOG_LEVEL.ERROR, LOG_LEVEL.SILENT] as const;
const ENVIRONMENTS = [RUNTIME_ENV.DEVELOPMENT, RUNTIME_ENV.PRODUCTION, RUNTIME_ENV.TEST] as const;
const MIN_SECRET = 16;
const DEFAULT_HOST = "127.0.0.1";
const DEFAULT_PORT = 8787;

export const ENV_KEY = {
	PORT: "PORT",
	HOST: "HOST",
	NODE_ENV: "NODE_ENV",
	LOG_LEVEL: "LOG_LEVEL",
	DATABASE_DIR: "DATABASE_DIR",
	DATABASE_SNAPSHOT: "DATABASE_SNAPSHOT",
	WEB_DIST_DIR: "WEB_DIST_DIR",
	DEMO_NOW: "DEMO_NOW",
	WEBHOOK_TOLERANCE_SECONDS: "WEBHOOK_TOLERANCE_SECONDS",
	WEBHOOK_SECRET_QRIS: "WEBHOOK_SECRET_QRIS",
	WEBHOOK_SECRET_VA: "WEBHOOK_SECRET_VA",
	WEBHOOK_SECRET_EWALLET: "WEBHOOK_SECRET_EWALLET",
} as const;

const configSchema = z.object({
	[ENV_KEY.PORT]: z.coerce.number().int().min(1).max(65_535).default(DEFAULT_PORT),
	[ENV_KEY.HOST]: z.string().default(DEFAULT_HOST),
	[ENV_KEY.NODE_ENV]: z.enum(ENVIRONMENTS).default(RUNTIME_ENV.DEVELOPMENT),
	[ENV_KEY.LOG_LEVEL]: z.enum(LEVELS).optional(),
	[ENV_KEY.DATABASE_DIR]: z.string().min(1).optional(),
	[ENV_KEY.DATABASE_SNAPSHOT]: z.string().min(1).optional(),
	[ENV_KEY.WEB_DIST_DIR]: z.string().min(1).optional(),
	[ENV_KEY.DEMO_NOW]: z.iso.datetime({ offset: true }).optional(),
	[ENV_KEY.WEBHOOK_TOLERANCE_SECONDS]: z.coerce.number().int().min(30).max(3_600).default(300),
	[ENV_KEY.WEBHOOK_SECRET_QRIS]: z.string().min(MIN_SECRET),
	[ENV_KEY.WEBHOOK_SECRET_VA]: z.string().min(MIN_SECRET),
	[ENV_KEY.WEBHOOK_SECRET_EWALLET]: z.string().min(MIN_SECRET),
});

export type TApiConfig = z.infer<typeof configSchema>;

export const loadConfig = (env: Readonly<Record<string, string | undefined>>): TApiConfig =>
	configSchema.parse(env);

export const logLevelOf = (config: TApiConfig): (typeof LEVELS)[number] =>
	config[ENV_KEY.LOG_LEVEL] ??
	(config[ENV_KEY.NODE_ENV] === RUNTIME_ENV.PRODUCTION ? LOG_LEVEL.INFO : LOG_LEVEL.DEBUG);
