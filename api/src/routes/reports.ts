import { addDays, asOfQuery, cashQuery, rangeQuery } from "@lr/contracts";
import { ageing, cashPosition, feeAnalysis } from "@lr/reports";
import { Hono } from "hono";
import type { TApiDeps } from "../deps";
import { parseWith } from "../errors";
import type { TAppEnv } from "../middleware/request-context";
import { asOfDate, rangeOr } from "./context";

const LEAD_DAYS = 3;
const CASH_LEAD_DAYS = 1;

export const reportRoutes = (deps: TApiDeps): Hono<TAppEnv> =>
	new Hono<TAppEnv>()
		.get("/cash-position", async (c): Promise<Response> => {
			const query = parseWith(cashQuery, c.req.query());
			const range = await rangeOr(deps, query.from, query.to);
			const from = query.from ?? addDays(range.from, -CASH_LEAD_DAYS);
			return c.json(
				await cashPosition(
					deps.database.db,
					from,
					range.to,
					query.knownAt === undefined ? undefined : new Date(query.knownAt),
				),
			);
		})
		.get("/fees", async (c): Promise<Response> => {
			const query = parseWith(rangeQuery, c.req.query());
			const range = await rangeOr(deps, query.from, query.to);
			return c.json(
				await feeAnalysis(deps.database.db, query.from ?? addDays(range.from, -LEAD_DAYS), range.to),
			);
		})
		.get("/ageing", async (c): Promise<Response> => {
			const query = parseWith(asOfQuery, c.req.query());
			return c.json(await ageing(deps.database.db, query.asOf ?? asOfDate(deps)));
		});
