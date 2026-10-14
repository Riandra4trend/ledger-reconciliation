import { randomUUID } from "node:crypto";
import type { TLogger } from "@lr/shared";
import type { MiddlewareHandler } from "hono";
import { API_COPY, API_LOG_EVENT } from "../copy";

export const CONTEXT_KEY = {
	REQUEST_ID: "requestId",
	LOGGER: "logger",
	ACTOR: "actor",
} as const;

export type TAppEnv = {
	Variables: {
		[CONTEXT_KEY.REQUEST_ID]: string;
		[CONTEXT_KEY.LOGGER]: TLogger;
		[CONTEXT_KEY.ACTOR]: string;
	};
};

export const HEADER = {
	REQUEST_ID: "x-request-id",
	ACTOR: "x-actor",
} as const;

const REQUEST_ID_PATTERN = /^[A-Za-z0-9._-]{8,64}$/;
const ACTOR_PATTERN = /^[a-z0-9._-]{3,60}$/;

const actorFrom = (header: string | undefined): string =>
	header !== undefined && ACTOR_PATTERN.test(header) ? header : API_COPY.DEFAULT_ACTOR;

export const requestContext =
	(logger: TLogger): MiddlewareHandler<TAppEnv> =>
	async (c, next): Promise<void> => {
		const incoming = c.req.header(HEADER.REQUEST_ID);
		const requestId = incoming !== undefined && REQUEST_ID_PATTERN.test(incoming) ? incoming : randomUUID();
		const child = logger.child({ request_id: requestId });
		c.set(CONTEXT_KEY.REQUEST_ID, requestId);
		c.set(CONTEXT_KEY.LOGGER, child);
		c.set(CONTEXT_KEY.ACTOR, actorFrom(c.req.header(HEADER.ACTOR)));
		const started = performance.now();
		await next();
		c.header(HEADER.REQUEST_ID, requestId);
		child.info(API_LOG_EVENT.REQUEST, {
			method: c.req.method,
			path: c.req.path,
			status: c.res.status,
			duration_ms: Math.round(performance.now() - started),
		});
	};
