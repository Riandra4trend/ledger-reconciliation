import { type TPaymentEventType, TRANSITION_OUTCOME, type TTransitionOutcome } from "@lr/contracts";
import type { TTx } from "@lr/shared/db";
import { A } from "@mobily/ts-belt";
import { and, asc, eq } from "drizzle-orm";
import { match } from "ts-pattern";
import { INBOX_STATUS, type TInboxRow, type TInboxStatus, webhookInbox } from "./db/schema";
import { storedEventSchema } from "./outbox/payloads";
import { applyEvent } from "./process-event";
import type { TPaymentEvent } from "./providers/types";

export const inboxStatusFor = (outcome: TTransitionOutcome): TInboxStatus =>
	match(outcome)
		.with(TRANSITION_OUTCOME.DEFERRED, (): TInboxStatus => INBOX_STATUS.DEFERRED)
		.with(TRANSITION_OUTCOME.UNKNOWN_INTENT, (): TInboxStatus => INBOX_STATUS.ORPHAN)
		.otherwise((): TInboxStatus => INBOX_STATUS.PROCESSED);

export const eventFromInbox = (row: TInboxRow): TPaymentEvent => {
	const stored = storedEventSchema.parse(row.event);
	return {
		...stored,
		type: stored.type as TPaymentEventType,
		occurredAt: new Date(stored.occurredAt),
	};
};

export const replayDeferred = async (tx: TTx, intentId: number, now: Date): Promise<number> => {
	const parked = await tx
		.select()
		.from(webhookInbox)
		.where(and(eq(webhookInbox.intentId, intentId), eq(webhookInbox.status, INBOX_STATUS.DEFERRED)))
		.orderBy(asc(webhookInbox.signedAt), asc(webhookInbox.id));
	return A.reduce(
		parked,
		Promise.resolve(0),
		async (previous: Promise<number>, row: TInboxRow): Promise<number> => {
			const count = await previous;
			const applied = await applyEvent(tx, row.id, eventFromInbox(row), now);
			await tx
				.update(webhookInbox)
				.set({ status: inboxStatusFor(applied.outcome), outcome: applied.outcome, processedAt: now })
				.where(eq(webhookInbox.id, row.id));
			return applied.outcome === TRANSITION_OUTCOME.DEFERRED ? count : count + 1;
		},
	);
};
