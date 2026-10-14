import { type TPaymentQuery, TRANSITION_OUTCOME, toRupiah } from "@lr/contracts";
import type { TExecutor } from "@lr/shared/db";
import { A, D } from "@mobily/ts-belt";
import { and, asc, desc, eq, or, type SQL, sql } from "drizzle-orm";
import {
	INBOX_STATUS,
	paymentEvents,
	paymentIntents,
	paymentTransactions,
	type TInboxRow,
	type TPaymentEventRow,
	webhookInbox,
	webhookRejections,
} from "./db/schema";
import { type TPaymentIntent, toIntent } from "./intents";

export type TIntentPage = {
	readonly items: ReadonlyArray<TPaymentIntent>;
	readonly total: number;
	readonly statusCounts: Readonly<Record<string, number>>;
};

export type TIntentDetail = {
	readonly intent: TPaymentIntent;
	readonly events: ReadonlyArray<TPaymentEventRow>;
	readonly deliveries: ReadonlyArray<TInboxRow>;
};

export type TRejectionCount = {
	readonly provider: string;
	readonly reason: string;
	readonly count: number;
};

export type TWebhookStats = {
	readonly delivered: number;
	readonly duplicates: number;
	readonly deferred: number;
	readonly orphans: number;
	readonly rejections: ReadonlyArray<TRejectionCount>;
};

const searchFilter = (search: string | undefined): SQL | undefined => {
	const text = search?.trim() ?? "";
	return text.length === 0
		? undefined
		: or(
				sql`${paymentIntents.orderRef} ilike ${`%${text}%`}`,
				sql`coalesce(${paymentIntents.vaNumber}, '') ilike ${`%${text}%`}`,
			);
};

export const listIntents = async (db: TExecutor, filter: TPaymentQuery): Promise<TIntentPage> => {
	const where = and(
		filter.status === undefined ? undefined : eq(paymentIntents.status, filter.status),
		filter.provider === undefined ? undefined : eq(paymentIntents.provider, filter.provider),
		searchFilter(filter.q),
	);
	const rows = await db
		.select()
		.from(paymentIntents)
		.where(where)
		.orderBy(desc(paymentIntents.createdAt), desc(paymentIntents.id))
		.limit(filter.limit)
		.offset(filter.offset);
	const counts = await db
		.select({ status: paymentIntents.status, count: sql<string>`count(*)::text` })
		.from(paymentIntents)
		.where(
			and(
				filter.provider === undefined ? undefined : eq(paymentIntents.provider, filter.provider),
				searchFilter(filter.q),
			),
		)
		.groupBy(paymentIntents.status);
	const statusCounts: Readonly<Record<string, number>> = D.fromPairs(
		A.map(counts, (row): readonly [string, number] => [row.status, toRupiah(row.count)]),
	);
	const total =
		filter.status === undefined
			? A.reduce(counts, 0, (sum: number, row): number => sum + toRupiah(row.count))
			: (statusCounts[filter.status] ?? 0);
	return { items: A.map(rows, toIntent), total, statusCounts };
};

export const getIntentDetail = async (db: TExecutor, id: number): Promise<TIntentDetail | null> => {
	const [row] = await db.select().from(paymentIntents).where(eq(paymentIntents.id, id));
	if (row === undefined) {
		return null;
	}
	const events = await db
		.select()
		.from(paymentEvents)
		.where(eq(paymentEvents.intentId, id))
		.orderBy(asc(paymentEvents.id));
	const deliveries = await db
		.select()
		.from(webhookInbox)
		.where(eq(webhookInbox.intentId, id))
		.orderBy(asc(webhookInbox.receivedAt), asc(webhookInbox.id));
	return { intent: toIntent(row), events, deliveries };
};

export const webhookStats = async (db: TExecutor): Promise<TWebhookStats> => {
	const [inbox] = await db
		.select({
			delivered: sql<string>`coalesce(sum(${webhookInbox.attempts}), 0)::text`,
			duplicates: sql<string>`coalesce(sum(${webhookInbox.attempts} - 1), 0)::text`,
			orphans: sql<string>`count(*) filter (where ${webhookInbox.status} = ${INBOX_STATUS.ORPHAN})::text`,
		})
		.from(webhookInbox);
	const [parked] = await db
		.select({ count: sql<string>`count(*)::text` })
		.from(paymentEvents)
		.where(eq(paymentEvents.outcome, TRANSITION_OUTCOME.DEFERRED));
	const rejections = await db
		.select({
			provider: webhookRejections.provider,
			reason: webhookRejections.reason,
			count: sql<string>`count(*)::text`,
		})
		.from(webhookRejections)
		.groupBy(webhookRejections.provider, webhookRejections.reason);
	return {
		delivered: toRupiah(inbox?.delivered ?? 0),
		duplicates: toRupiah(inbox?.duplicates ?? 0),
		deferred: toRupiah(parked?.count ?? 0),
		orphans: toRupiah(inbox?.orphans ?? 0),
		rejections: A.map(rejections, (row): TRejectionCount => ({ ...row, count: toRupiah(row.count) })),
	};
};

export type TIntentTransaction = {
	readonly provider: string;
	readonly providerTxnId: string;
	readonly kind: string;
};

export const intentTransactions = (
	db: TExecutor,
	intentId: number,
): Promise<ReadonlyArray<TIntentTransaction>> =>
	db
		.select({
			provider: paymentTransactions.provider,
			providerTxnId: paymentTransactions.providerTxnId,
			kind: paymentTransactions.kind,
		})
		.from(paymentTransactions)
		.where(eq(paymentTransactions.intentId, intentId));
