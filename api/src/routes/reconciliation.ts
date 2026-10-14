import { manualMatchBody, rangeQuery, type TDecisionWire, type TMatchRunWire } from "@lr/contracts";
import { confirmMatch, getWorkbench, manualMatch, rejectMatch, runMatching } from "@lr/reconciliation";
import { Hono } from "hono";
import { reconDeps, type TApiDeps } from "../deps";
import { parseWith } from "../errors";
import { CONTEXT_KEY, type TAppEnv } from "../middleware/request-context";
import { asOfDate, rangeOr } from "./context";

const ID_PATTERN = /^\d{1,12}$/;

export const idParam = (value: string): number => (ID_PATTERN.test(value) ? Number(value) : 0);

const bodyOf = async (request: Request): Promise<unknown> => request.json().catch((): null => null);

export const reconciliationRoutes = (deps: TApiDeps): Hono<TAppEnv> =>
	new Hono<TAppEnv>()
		.get("/workbench", async (c): Promise<Response> => {
			const query = parseWith(rangeQuery, c.req.query());
			const range = await rangeOr(deps, query.from, query.to);
			return c.json(await getWorkbench(deps.database.db, { ...range, asOf: asOfDate(deps) }));
		})
		.post("/reconciliation/run", async (c): Promise<Response> => {
			await deps.relayer.drain();
			const summary = await runMatching(reconDeps(deps));
			const body: TMatchRunWire = {
				proposals: summary.proposals,
				confirmed: summary.confirmed,
				suggested: summary.suggested,
				duplicates: summary.duplicates,
				unmatched: summary.unmatched,
				exceptionsOpened: summary.exceptions.opened,
				exceptionsCleared: summary.exceptions.cleared,
			};
			return c.json(body);
		})
		.post("/matches", async (c): Promise<Response> => {
			const body = parseWith(manualMatchBody, await bodyOf(c.req.raw));
			const decision: TDecisionWire = await manualMatch(reconDeps(deps), body, c.get(CONTEXT_KEY.ACTOR));
			return c.json(decision, 201);
		})
		.post("/matches/:id/confirm", async (c): Promise<Response> => {
			const decision: TDecisionWire = await confirmMatch(
				reconDeps(deps),
				idParam(c.req.param("id")),
				c.get(CONTEXT_KEY.ACTOR),
			);
			return c.json(decision);
		})
		.post("/matches/:id/reject", async (c): Promise<Response> => {
			const decision: TDecisionWire = await rejectMatch(
				reconDeps(deps),
				idParam(c.req.param("id")),
				c.get(CONTEXT_KEY.ACTOR),
			);
			return c.json(decision);
		});
