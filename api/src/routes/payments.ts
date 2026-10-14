import {
	createIntentBody,
	ERROR_CODE,
	paymentQuery,
	SOURCE_TYPE,
	type TPaymentPageWire,
	type TWebhookStatsWire,
} from "@lr/contracts";
import { journalsBySource } from "@lr/ledger";
import {
	createPaymentIntent,
	getIntentDetail,
	intentTransactions,
	listIntents,
	webhookStats,
} from "@lr/payments";
import { appError } from "@lr/shared";
import { A } from "@mobily/ts-belt";
import { Hono } from "hono";
import type { TApiDeps } from "../deps";
import { parseWith } from "../errors";
import type { TAppEnv } from "../middleware/request-context";
import { summaryOfJournal } from "../presenters/journal";
import { intentWire, paymentDetailWire } from "../presenters/payment";
import { idParam } from "./reconciliation";

const SEPARATOR = ":";
const bodyOf = async (request: Request): Promise<unknown> => request.json().catch((): null => null);

export const paymentRoutes = (deps: TApiDeps): Hono<TAppEnv> =>
	new Hono<TAppEnv>()
		.get("/payments", async (c): Promise<Response> => {
			const query = parseWith(paymentQuery, c.req.query());
			const page = await listIntents(deps.database.db, query);
			const body: TPaymentPageWire = {
				items: A.map(page.items, intentWire),
				total: page.total,
				limit: query.limit,
				offset: query.offset,
				statusCounts: page.statusCounts,
			};
			return c.json(body);
		})
		.post("/payments", async (c): Promise<Response> => {
			const body = parseWith(createIntentBody, await bodyOf(c.req.raw));
			const intent = await createPaymentIntent(
				deps.database.db,
				{ ...body, expiresAt: new Date(body.expiresAt) },
				deps.clock,
			);
			return c.json(intentWire(intent), 201);
		})
		.get("/payments/:id", async (c): Promise<Response> => {
			const id = idParam(c.req.param("id"));
			const detail = await getIntentDetail(deps.database.db, id);
			if (detail === null) {
				throw appError(ERROR_CODE.NOT_FOUND, { intentId: c.req.param("id") });
			}
			const transactions = await intentTransactions(deps.database.db, id);
			const sources = A.map(transactions, (txn): string => `${txn.provider}${SEPARATOR}${txn.providerTxnId}`);
			const journals = [
				...(await journalsBySource(deps.database.db, SOURCE_TYPE.PAYMENT_CAPTURE, sources)),
				...(await journalsBySource(deps.database.db, SOURCE_TYPE.PAYMENT_REFUND, sources)),
			];
			return c.json(paymentDetailWire(detail, A.map(journals, summaryOfJournal)));
		})
		.get("/webhooks/stats", async (c): Promise<Response> => {
			const body: TWebhookStatsWire = await webhookStats(deps.database.db);
			return c.json(body);
		});
