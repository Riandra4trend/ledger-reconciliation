import type {
	TDeliveryWire,
	TJournalSummaryWire,
	TPaymentDetailWire,
	TPaymentEventWire,
	TPaymentIntentWire,
} from "@lr/contracts";
import type { TInboxRow, TIntentDetail, TPaymentEventRow, TPaymentIntent } from "@lr/payments";
import { maskValue } from "@lr/shared";
import { A } from "@mobily/ts-belt";

export const intentWire = (intent: TPaymentIntent): TPaymentIntentWire => ({
	id: intent.id,
	orderRef: intent.orderRef,
	provider: intent.provider,
	amount: intent.amount,
	status: intent.status,
	amountPaid: intent.amountPaid,
	amountRefunded: intent.amountRefunded,
	vaNumber: intent.vaNumber === null ? null : maskValue(intent.vaNumber),
	customerLabel: intent.customerLabel,
	expiresAt: intent.expiresAt.toISOString(),
	createdAt: intent.createdAt.toISOString(),
	updatedAt: intent.updatedAt.toISOString(),
});

const eventWire = (row: TPaymentEventRow): TPaymentEventWire => ({
	id: row.id,
	eventType: row.eventType,
	fromStatus: row.fromStatus,
	toStatus: row.toStatus,
	outcome: row.outcome,
	amount: row.amount,
	occurredAt: row.occurredAt.toISOString(),
	recordedAt: row.recordedAt.toISOString(),
});

const deliveryWire = (row: TInboxRow): TDeliveryWire => ({
	id: row.id,
	eventId: row.eventId,
	eventType: row.eventType,
	outcome: row.outcome,
	attempts: row.attempts,
	signedAt: row.signedAt.toISOString(),
	receivedAt: row.receivedAt.toISOString(),
});

export const paymentDetailWire = (
	detail: TIntentDetail,
	journals: ReadonlyArray<TJournalSummaryWire>,
): TPaymentDetailWire => ({
	intent: intentWire(detail.intent),
	events: A.map(detail.events, eventWire),
	deliveries: A.map(detail.deliveries, deliveryWire),
	journals,
});
