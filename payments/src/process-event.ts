import {
	OUTBOX_TOPIC,
	PAYMENT_EVENT_TYPE,
	type TOutboxTopic,
	type TPaymentStatus,
	TRANSITION_OUTCOME,
	type TTransitionOutcome,
} from "@lr/contracts";
import type { TTx } from "@lr/shared/db";
import { A } from "@mobily/ts-belt";
import { and, eq } from "drizzle-orm";
import { match } from "ts-pattern";
import {
	outboxMessages,
	paymentEvents,
	paymentIntents,
	paymentTransactions,
	type TIntentRow,
	TRANSACTION_KIND,
	type TTransactionKind,
} from "./db/schema";
import type { TCaptureMessage, TRefundMessage } from "./outbox/payloads";
import type { TPaymentEvent } from "./providers/types";
import { EFFECT, type TEffect, transition } from "./state-machine";

type TOutboxDraft = {
	readonly topic: TOutboxTopic;
	readonly payload: TCaptureMessage | TRefundMessage;
};

export type TApplyResult = {
	readonly outcome: TTransitionOutcome;
	readonly intentId: number | null;
	readonly status: TPaymentStatus | null;
	readonly effects: ReadonlyArray<TEffect>;
};

const UNKNOWN: TApplyResult = {
	outcome: TRANSITION_OUTCOME.UNKNOWN_INTENT,
	intentId: null,
	status: null,
	effects: [],
};

const findIntent = async (tx: TTx, event: TPaymentEvent): Promise<TIntentRow | null> => {
	const where =
		event.vaNumber === null
			? eq(paymentIntents.orderRef, event.orderRef ?? "")
			: eq(paymentIntents.vaNumber, event.vaNumber);
	const [row] = await tx.select().from(paymentIntents).where(where).for("update");
	return row ?? null;
};

const transactionKind = (event: TPaymentEvent): TTransactionKind =>
	event.type === PAYMENT_EVENT_TYPE.REFUNDED ? TRANSACTION_KIND.REFUND : TRANSACTION_KIND.CAPTURE;

const isKnownTransaction = async (tx: TTx, event: TPaymentEvent): Promise<boolean> => {
	const moving = event.type === PAYMENT_EVENT_TYPE.SUCCEEDED || event.type === PAYMENT_EVENT_TYPE.REFUNDED;
	const rows = moving
		? await tx
				.select({ id: paymentTransactions.providerTxnId })
				.from(paymentTransactions)
				.where(
					and(
						eq(paymentTransactions.provider, event.provider),
						eq(paymentTransactions.providerTxnId, event.providerTxnId),
						eq(paymentTransactions.kind, transactionKind(event)),
					),
				)
		: [];
	return !A.isEmpty(rows);
};

const eventAmount = (event: TPaymentEvent, intent: TIntentRow): number =>
	event.amount ??
	(event.type === PAYMENT_EVENT_TYPE.REFUNDED ? intent.amountPaid - intent.amountRefunded : intent.amount);

const recordEffect = async (
	tx: TTx,
	intent: TIntentRow,
	event: TPaymentEvent,
	effect: TEffect,
	now: Date,
): Promise<void> => {
	const amount = effect.type === EFFECT.CAPTURE ? effect.gross : effect.amount;
	await tx.insert(paymentTransactions).values({
		provider: event.provider,
		providerTxnId: event.providerTxnId,
		kind: transactionKind(event),
		intentId: intent.id,
		amount,
		occurredAt: event.occurredAt,
	});
	const message = match(effect)
		.with(
			{ type: EFFECT.CAPTURE },
			(captured): TOutboxDraft => ({
				topic: OUTBOX_TOPIC.PAYMENT_CAPTURED,
				payload: {
					intentId: intent.id,
					orderRef: intent.orderRef,
					provider: event.provider,
					providerTxnId: event.providerTxnId,
					gross: captured.gross,
					applied: captured.applied,
					excess: captured.excess,
					capturedAt: event.occurredAt.toISOString(),
					vaNumber: intent.vaNumber,
				} satisfies TCaptureMessage,
			}),
		)
		.with(
			{ type: EFFECT.REFUND },
			(refunded): TOutboxDraft => ({
				topic: OUTBOX_TOPIC.PAYMENT_REFUNDED,
				payload: {
					intentId: intent.id,
					orderRef: intent.orderRef,
					provider: event.provider,
					providerTxnId: event.providerTxnId,
					amount: refunded.amount,
					refundedAt: event.occurredAt.toISOString(),
				} satisfies TRefundMessage,
			}),
		)
		.exhaustive();
	await tx.insert(outboxMessages).values({
		topic: message.topic,
		aggregateId: String(intent.id),
		payload: { ...message.payload },
		createdAt: now,
		attempts: 0,
	});
};

export const applyEvent = async (
	tx: TTx,
	inboxId: number,
	event: TPaymentEvent,
	now: Date,
): Promise<TApplyResult> => {
	const intent = await findIntent(tx, event);
	if (intent === null) {
		return UNKNOWN;
	}
	const result = transition(intent, {
		type: event.type,
		amount: eventAmount(event, intent),
		knownTransaction: await isKnownTransaction(tx, event),
	});
	if (result.next !== intent) {
		await tx
			.update(paymentIntents)
			.set({
				status: result.next.status,
				amountPaid: result.next.amountPaid,
				amountRefunded: result.next.amountRefunded,
				updatedAt: now,
				version: intent.version + 1,
			})
			.where(and(eq(paymentIntents.id, intent.id), eq(paymentIntents.version, intent.version)));
	}
	await tx.insert(paymentEvents).values({
		intentId: intent.id,
		inboxId,
		eventType: event.type,
		fromStatus: intent.status,
		toStatus: result.next.status,
		outcome: result.outcome,
		amount: event.amount,
		occurredAt: event.occurredAt,
		recordedAt: now,
	});
	await A.reduce(
		result.effects,
		Promise.resolve(),
		async (previous: Promise<void>, effect: TEffect): Promise<void> => {
			await previous;
			await recordEffect(tx, intent, event, effect, now);
		},
	);
	return {
		outcome: result.outcome,
		intentId: intent.id,
		status: result.next.status,
		effects: result.effects,
	};
};
