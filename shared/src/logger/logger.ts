import { G } from "@mobily/ts-belt";
import { RUNTIME_ENV, SERVICE } from "../service";
import { APP_VERSION } from "../version";
import { redactFields, scrubText } from "./redact";

export const LOG_LEVEL = {
	DEBUG: "debug",
	INFO: "info",
	WARN: "warn",
	ERROR: "error",
	SILENT: "silent",
} as const;
export type TLogLevel = (typeof LOG_LEVEL)[keyof typeof LOG_LEVEL];

export type TLogFields = Readonly<Record<string, unknown>>;
type TLogMethod = (event: string, fields?: TLogFields) => void;

export type TLogger = {
	readonly debug: TLogMethod;
	readonly info: TLogMethod;
	readonly warn: TLogMethod;
	readonly error: TLogMethod;
	readonly child: (fields: TLogFields) => TLogger;
};

export type TLoggerOptions = {
	readonly service: string;
	readonly env: string;
	readonly level: TLogLevel;
	readonly sink?: (line: string) => void;
	readonly base?: TLogFields;
};

const LEVEL_RANK: Readonly<Record<TLogLevel, number>> = {
	[LOG_LEVEL.DEBUG]: 10,
	[LOG_LEVEL.INFO]: 20,
	[LOG_LEVEL.WARN]: 30,
	[LOG_LEVEL.ERROR]: 40,
	[LOG_LEVEL.SILENT]: 100,
};

const stdoutSink = (line: string): void => {
	process.stdout.write(line);
};

export const serializeError = (error: unknown): TLogFields =>
	error instanceof Error
		? {
				name: error.name,
				message: scrubText(error.message),
				code: (error as { code?: unknown }).code ?? null,
				stack: error.stack ?? null,
			}
		: { message: G.isString(error) ? scrubText(error) : String(error) };

export const createLogger = (options: TLoggerOptions): TLogger => {
	const sink = options.sink ?? stdoutSink;
	const base = options.base ?? {};
	const write =
		(level: TLogLevel): TLogMethod =>
		(event: string, fields?: TLogFields): void => {
			if (LEVEL_RANK[level] < LEVEL_RANK[options.level]) {
				return;
			}
			const record = {
				ts: new Date().toISOString(),
				level,
				service: options.service,
				version: APP_VERSION,
				env: options.env,
				msg: event,
				...redactFields(base),
				...redactFields(fields ?? {}),
			};
			sink(`${JSON.stringify(record)}\n`);
		};
	return {
		debug: write(LOG_LEVEL.DEBUG),
		info: write(LOG_LEVEL.INFO),
		warn: write(LOG_LEVEL.WARN),
		error: write(LOG_LEVEL.ERROR),
		child: (fields: TLogFields): TLogger => createLogger({ ...options, base: { ...base, ...fields } }),
	};
};

export const silentLogger: TLogger = createLogger({
	service: SERVICE.TEST,
	env: RUNTIME_ENV.TEST,
	level: LOG_LEVEL.SILENT,
});
