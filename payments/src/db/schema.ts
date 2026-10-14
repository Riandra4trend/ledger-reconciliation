import type {
	TOutboxTopic,
	TPaymentEventType,
	TPaymentStatus,
	TProvider,
	TTransitionOutcome,
	TWebhookOutcome,
	TWebhookRejection,
} from "@lr/contracts";
import { bigint, boolean, integer, jsonb, pgTable, text, timestamp } from "drizzle-orm/pg-core";

const TZ = { withTimezone: true, mode: "date" } as const;
const NUMBER = { mode: "number" } as const;

export const INBOX_STATUS = {
	PROCESSED: "processed",
	DEFERRED: "deferred",
	ORPHAN: "orphan",
} as const;
export type TInboxStatus = (typeof INBOX_STATUS)[keyof typeof INBOX_STATUS];

export const TRANSACTION_KIND = {
	CAPTURE: "capture",
	REFUND: "refund",
} as const;
export type TTransactionKind = (typeof TRANSACTION_KIND)[keyof typeof TRANSACTION_KIND];

export const paymentIntents = pgTable("payment_intents", {
	id: bigint("id", NUMBER).primaryKey().generatedAlwaysAsIdentity(),
	orderRef: text("order_ref").notNull(),
	provider: text("provider").$type<TProvider>().notNull(),
	amount: bigint("amount", NUMBER).notNull(),
	allowPartial: boolean("allow_partial").notNull(),
	status: text("status").$type<TPaymentStatus>().notNull(),
	amountPaid: bigint("amount_paid", NUMBER).notNull(),
	amountRefunded: bigint("amount_refunded", NUMBER).notNull(),
	vaNumber: text("va_number"),
	customerLabel: text("customer_label"),
	expiresAt: timestamp("expires_at", TZ).notNull(),
	createdAt: timestamp("created_at", TZ).notNull(),
	updatedAt: timestamp("updated_at", TZ).notNull(),
	version: integer("version").notNull(),
});

export const paymentTransactions = pgTable("payment_transactions", {
	provider: text("provider").$type<TProvider>().notNull(),
	providerTxnId: text("provider_txn_id").notNull(),
	kind: text("kind").$type<TTransactionKind>().notNull(),
	intentId: bigint("intent_id", NUMBER).notNull(),
	amount: bigint("amount", NUMBER).notNull(),
	occurredAt: timestamp("occurred_at", TZ).notNull(),
});

export const webhookInbox = pgTable("webhook_inbox", {
	id: bigint("id", NUMBER).primaryKey().generatedAlwaysAsIdentity(),
	provider: text("provider").$type<TProvider>().notNull(),
	eventId: text("event_id").notNull(),
	eventType: text("event_type").$type<TPaymentEventType>().notNull(),
	intentId: bigint("intent_id", NUMBER),
	event: jsonb("event").$type<Record<string, unknown>>().notNull(),
	bodySha256: text("body_sha256").notNull(),
	signedAt: timestamp("signed_at", TZ).notNull(),
	receivedAt: timestamp("received_at", TZ).notNull(),
	status: text("status").$type<TInboxStatus>().notNull(),
	outcome: text("outcome").$type<TWebhookOutcome>().notNull(),
	attempts: integer("attempts").notNull(),
	processedAt: timestamp("processed_at", TZ),
});

export const webhookRejections = pgTable("webhook_rejections", {
	id: bigint("id", NUMBER).primaryKey().generatedAlwaysAsIdentity(),
	provider: text("provider").notNull(),
	reason: text("reason").$type<TWebhookRejection>().notNull(),
	bodySha256: text("body_sha256").notNull(),
	receivedAt: timestamp("received_at", TZ).notNull(),
});

export const paymentEvents = pgTable("payment_events", {
	id: bigint("id", NUMBER).primaryKey().generatedAlwaysAsIdentity(),
	intentId: bigint("intent_id", NUMBER).notNull(),
	inboxId: bigint("inbox_id", NUMBER),
	eventType: text("event_type").$type<TPaymentEventType>().notNull(),
	fromStatus: text("from_status").$type<TPaymentStatus>().notNull(),
	toStatus: text("to_status").$type<TPaymentStatus>().notNull(),
	outcome: text("outcome").$type<TTransitionOutcome>().notNull(),
	amount: bigint("amount", NUMBER),
	occurredAt: timestamp("occurred_at", TZ).notNull(),
	recordedAt: timestamp("recorded_at", TZ).notNull(),
});

export const outboxMessages = pgTable("outbox_messages", {
	id: bigint("id", NUMBER).primaryKey().generatedAlwaysAsIdentity(),
	topic: text("topic").$type<TOutboxTopic>().notNull(),
	aggregateId: text("aggregate_id").notNull(),
	payload: jsonb("payload").$type<Record<string, unknown>>().notNull(),
	createdAt: timestamp("created_at", TZ).notNull(),
	publishedAt: timestamp("published_at", TZ),
	attempts: integer("attempts").notNull(),
	lastError: text("last_error"),
});

export type TIntentRow = typeof paymentIntents.$inferSelect;
export type TInboxRow = typeof webhookInbox.$inferSelect;
export type TOutboxRow = typeof outboxMessages.$inferSelect;
export type TPaymentEventRow = typeof paymentEvents.$inferSelect;
