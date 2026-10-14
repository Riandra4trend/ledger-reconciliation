import {
	PROVIDER_PROFILE,
	PROVIDERS,
	settlementImportBody,
	statementImportBody,
	type TImportHistoryWire,
	type TMeta,
	type TProvider,
	type TProviderChannelWire,
	type TStatementImportWire,
} from "@lr/contracts";
import {
	importHistory,
	importSettlement,
	importStatement,
	type TStatementImportRow,
} from "@lr/reconciliation";
import { APP_VERSION } from "@lr/shared";
import { A } from "@mobily/ts-belt";
import { Hono } from "hono";
import { reconDeps, type TApiDeps } from "../deps";
import { parseWith } from "../errors";
import type { TAppEnv } from "../middleware/request-context";
import { asOfDate, statementRange } from "./context";

const bodyOf = async (request: Request): Promise<unknown> => request.json().catch((): null => null);

export const importRoutes = (deps: TApiDeps): Hono<TAppEnv> =>
	new Hono<TAppEnv>()
		.get("/imports", async (c): Promise<Response> => {
			const history = await importHistory(deps.database.db);
			const body: TImportHistoryWire = {
				statements: A.map(
					history.statements,
					(row: TStatementImportRow): TStatementImportWire => ({
						...row,
						importedAt: row.importedAt.toISOString(),
					}),
				),
				batches: history.batches,
			};
			return c.json(body);
		})
		.post("/imports/statements", async (c): Promise<Response> => {
			const body = parseWith(statementImportBody, await bodyOf(c.req.raw));
			const summary = await importStatement(reconDeps(deps), body);
			return c.json({ ...summary, importedAt: summary.importedAt.toISOString() }, 201);
		})
		.post("/imports/settlements", async (c): Promise<Response> => {
			const body = parseWith(settlementImportBody, await bodyOf(c.req.raw));
			await deps.relayer.drain();
			const summary = await importSettlement(reconDeps(deps), body);
			return c.json({ ...summary, importedAt: summary.importedAt.toISOString() }, 201);
		})
		.get("/meta", async (c): Promise<Response> => {
			const range = await statementRange(deps);
			const body: TMeta = {
				version: APP_VERSION,
				now: deps.clock.now().toISOString(),
				asOf: asOfDate(deps),
				statementFrom: range?.from ?? null,
				statementTo: range?.to ?? null,
				company: deps.company,
				team: deps.team,
				providers: A.map(
					PROVIDERS,
					(provider: TProvider): TProviderChannelWire => ({
						provider,
						channel: PROVIDER_PROFILE[provider].channel,
					}),
				),
			};
			return c.json(body);
		});
