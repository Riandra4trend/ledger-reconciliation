import {
	asOfQuery,
	ERROR_CODE,
	journalQuery,
	reverseBody,
	type TAccountBalanceWire,
	type TAccountCode,
	type TJournalSummaryWire,
	type TPage,
	wibDayStart,
	wibEndOfDay,
} from "@lr/contracts";
import {
	balancesAt,
	getJournal,
	listAccounts,
	listJournals,
	presentBalance,
	reverseJournal,
	type TAccountDefinition,
} from "@lr/ledger";
import { appError } from "@lr/shared";
import { A } from "@mobily/ts-belt";
import { Hono } from "hono";
import type { TApiDeps } from "../deps";
import { parseWith } from "../errors";
import { CONTEXT_KEY, type TAppEnv } from "../middleware/request-context";
import { journalSummaryWire, journalWire } from "../presenters/journal";
import { asOfDate } from "./context";
import { idParam } from "./reconciliation";

const REVERSE_KEY = (id: number, actor: string): string => `reverse:${id}:${actor}`;
const bodyOf = async (request: Request): Promise<unknown> => request.json().catch((): null => null);

export const journalRoutes = (deps: TApiDeps): Hono<TAppEnv> =>
	new Hono<TAppEnv>()
		.get("/journals", async (c): Promise<Response> => {
			const query = parseWith(journalQuery, c.req.query());
			const page = await listJournals(deps.database.db, {
				...(query.account === undefined ? {} : { accountCode: query.account as TAccountCode }),
				...(query.kind === undefined ? {} : { kind: query.kind }),
				...(query.from === undefined ? {} : { from: wibDayStart(query.from) }),
				...(query.to === undefined ? {} : { to: wibEndOfDay(query.to) }),
				...(query.q === undefined ? {} : { search: query.q }),
				limit: query.limit,
				offset: query.offset,
			});
			const body: TPage<TJournalSummaryWire> = {
				items: A.map(page.items, journalSummaryWire),
				total: page.total,
				limit: query.limit,
				offset: query.offset,
			};
			return c.json(body);
		})
		.get("/journals/:id", async (c): Promise<Response> => {
			const journal = await getJournal(deps.database.db, idParam(c.req.param("id")));
			if (journal === null) {
				throw appError(ERROR_CODE.NOT_FOUND, { journalId: c.req.param("id") });
			}
			return c.json(journalWire(journal));
		})
		.post("/journals/:id/reverse", async (c): Promise<Response> => {
			const body = parseWith(reverseBody, await bodyOf(c.req.raw));
			const id = idParam(c.req.param("id"));
			const result = await reverseJournal(
				deps.database.db,
				{ journalId: id, reason: body.reason, idempotencyKey: REVERSE_KEY(id, c.get(CONTEXT_KEY.ACTOR)) },
				deps.clock,
			);
			return c.json(journalWire(result.journal), result.replayed ? 200 : 201);
		})
		.get("/accounts", async (c): Promise<Response> => {
			const query = parseWith(asOfQuery, c.req.query());
			const balances = await balancesAt(deps.database.db, {
				asOf: wibEndOfDay(query.asOf ?? asOfDate(deps)),
			});
			const accounts = await listAccounts(deps.database.db);
			const body: ReadonlyArray<TAccountBalanceWire> = A.map(
				accounts,
				(account: TAccountDefinition): TAccountBalanceWire => {
					const balance = balances[account.code] ?? 0;
					return { ...account, balance, presented: presentBalance(account.code, balance) };
				},
			);
			return c.json(body);
		});
