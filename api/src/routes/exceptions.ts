import {
	assignBody,
	ERROR_CODE,
	exceptionQuery,
	resolveBody,
	type TExceptionPageWire,
	type TExceptionWire,
} from "@lr/contracts";
import {
	assignException,
	getException,
	listExceptions,
	resolveException,
	type TExceptionRow,
} from "@lr/reconciliation";
import { appError } from "@lr/shared";
import { A } from "@mobily/ts-belt";
import { Hono } from "hono";
import { reconDeps, type TApiDeps } from "../deps";
import { parseWith } from "../errors";
import { CONTEXT_KEY, type TAppEnv } from "../middleware/request-context";
import { exceptionWire } from "../presenters/exception";
import { asOfDate } from "./context";
import { idParam } from "./reconciliation";

const bodyOf = async (request: Request): Promise<unknown> => request.json().catch((): null => null);

export const exceptionRoutes = (deps: TApiDeps): Hono<TAppEnv> =>
	new Hono<TAppEnv>()
		.get("/", async (c): Promise<Response> => {
			const query = parseWith(exceptionQuery, c.req.query());
			const page = await listExceptions(deps.database.db, query);
			const asOf = asOfDate(deps);
			const body: TExceptionPageWire = {
				items: A.map(
					page.items,
					(row: TExceptionRow): TExceptionWire => exceptionWire(row, asOf, deps.clock.now()),
				),
				total: page.total,
				limit: query.limit,
				offset: query.offset,
				countsByKind: page.countsByKind,
				countsByStatus: page.countsByStatus,
			};
			return c.json(body);
		})
		.get("/:id", async (c): Promise<Response> => {
			const row = await getException(deps.database.db, idParam(c.req.param("id")));
			if (row === null) {
				throw appError(ERROR_CODE.NOT_FOUND, { exceptionId: c.req.param("id") });
			}
			return c.json(exceptionWire(row, asOfDate(deps), deps.clock.now()));
		})
		.post("/:id/assign", async (c): Promise<Response> => {
			const body = parseWith(assignBody, await bodyOf(c.req.raw));
			const row = await assignException(
				reconDeps(deps),
				idParam(c.req.param("id")),
				body,
				c.get(CONTEXT_KEY.ACTOR),
			);
			return c.json(exceptionWire(row, asOfDate(deps), deps.clock.now()));
		})
		.post("/:id/resolve", async (c): Promise<Response> => {
			const body = parseWith(resolveBody, await bodyOf(c.req.raw));
			const row = await resolveException(
				reconDeps(deps),
				idParam(c.req.param("id")),
				body,
				c.get(CONTEXT_KEY.ACTOR),
			);
			return c.json(exceptionWire(row, asOfDate(deps), deps.clock.now()));
		});
