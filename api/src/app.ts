import { randomUUID } from "node:crypto";
import { relative } from "node:path";
import { serveStatic } from "@hono/node-server/serve-static";
import { serializeError } from "@lr/shared";
import { A } from "@mobily/ts-belt";
import { Hono, type MiddlewareHandler } from "hono";
import { API_LOG_EVENT } from "./copy";
import type { TApiDeps } from "./deps";
import { notFoundResponse, toErrorResponse } from "./errors";
import { CONTEXT_KEY, requestContext, type TAppEnv } from "./middleware/request-context";
import { exceptionRoutes } from "./routes/exceptions";
import { healthRoutes } from "./routes/health";
import { importRoutes } from "./routes/imports";
import { journalRoutes } from "./routes/journals";
import { paymentRoutes } from "./routes/payments";
import { reconciliationRoutes } from "./routes/reconciliation";
import { reportRoutes } from "./routes/reports";
import { webhookRoutes } from "./routes/webhooks";

export type TAppOptions = {
	readonly webDistDir?: string;
};

const SERVER_ERROR = 500;
const NOT_FOUND = 404;
const API_PREFIXES: ReadonlyArray<string> = ["/api", "/webhooks", "/health"];
const INDEX_FILE = "index.html";
const SLASH = "/";
const BACKSLASH = /\\/g;

const isApiPath = (path: string): boolean =>
	A.some(API_PREFIXES, (prefix: string): boolean => path.startsWith(prefix));

type TMiddleware = MiddlewareHandler<TAppEnv>;

const unlessApi =
	(handler: TMiddleware): TMiddleware =>
	async (c, next): ReturnType<TMiddleware> =>
		isApiPath(c.req.path) ? next() : handler(c, next);

const mountWeb = (app: Hono<TAppEnv>, webDistDir: string): void => {
	const root = relative(process.cwd(), webDistDir).replace(BACKSLASH, SLASH);
	app.use("/*", unlessApi(serveStatic<TAppEnv>({ root })));
	app.get("/*", unlessApi(serveStatic<TAppEnv>({ path: `${root}${SLASH}${INDEX_FILE}` })));
};

export const createApp = (deps: TApiDeps, options: TAppOptions = {}): Hono<TAppEnv> => {
	const app = new Hono<TAppEnv>();
	app.use("*", requestContext(deps.logger));
	app.route("/health", healthRoutes(deps));
	app.route("/api/health", healthRoutes(deps));
	app.route("/webhooks", webhookRoutes(deps));
	app.route("/api", reconciliationRoutes(deps));
	app.route("/api/exceptions", exceptionRoutes(deps));
	app.route("/api", journalRoutes(deps));
	app.route("/api/reports", reportRoutes(deps));
	app.route("/api", paymentRoutes(deps));
	app.route("/api", importRoutes(deps));
	if (options.webDistDir !== undefined) {
		mountWeb(app, options.webDistDir);
	}
	app.onError((error, c): Response => {
		const requestId = c.get(CONTEXT_KEY.REQUEST_ID) ?? randomUUID();
		const response = toErrorResponse(error, requestId);
		const log = response.status >= SERVER_ERROR ? deps.logger.error : deps.logger.warn;
		log(API_LOG_EVENT.REQUEST_FAILED, {
			request_id: requestId,
			method: c.req.method,
			path: c.req.path,
			status: response.status,
			code: response.body.error.code,
			...(response.status >= SERVER_ERROR ? { err: serializeError(error) } : {}),
		});
		return c.json(response.body, response.status);
	});
	app.notFound(
		(c): Response => c.json(notFoundResponse(c.get(CONTEXT_KEY.REQUEST_ID) ?? randomUUID()).body, NOT_FOUND),
	);
	return app;
};
