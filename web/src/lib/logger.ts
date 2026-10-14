export const WEB_LOG_EVENT = {
	QUERY_FAILED: "web.query_failed",
	MUTATION_FAILED: "web.mutation_failed",
	RENDER_FAILED: "web.render_failed",
} as const;

type TFields = Readonly<Record<string, unknown>>;

const SERVICE = "web";
const LEVEL = { WARN: "warn", ERROR: "error" } as const;

const write = (level: string, event: string, fields: TFields): void => {
	const line = JSON.stringify({
		ts: new Date().toISOString(),
		level,
		service: SERVICE,
		version: __APP_VERSION__,
		msg: event,
		...fields,
	});
	if (level === LEVEL.ERROR) {
		console.error(line);
		return;
	}
	console.warn(line);
};

export const webLogger = {
	warn: (event: string, fields: TFields = {}): void => write(LEVEL.WARN, event, fields),
	error: (event: string, fields: TFields = {}): void => write(LEVEL.ERROR, event, fields),
};
