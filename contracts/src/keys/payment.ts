export const PAYMENT_STATUS = {
	PENDING: "pending",
	PARTIALLY_PAID: "partially_paid",
	PAID: "paid",
	EXPIRED: "expired",
	FAILED: "failed",
	REFUNDED: "refunded",
} as const;
export type TPaymentStatus = (typeof PAYMENT_STATUS)[keyof typeof PAYMENT_STATUS];

export const PAYMENT_EVENT_TYPE = {
	SUCCEEDED: "payment.succeeded",
	FAILED: "payment.failed",
	EXPIRED: "payment.expired",
	REFUNDED: "refund.succeeded",
} as const;
export type TPaymentEventType = (typeof PAYMENT_EVENT_TYPE)[keyof typeof PAYMENT_EVENT_TYPE];

export const TRANSITION_OUTCOME = {
	APPLIED: "applied",
	DUPLICATE_PAYMENT: "duplicate_payment",
	DUPLICATE_TRANSACTION: "duplicate_transaction",
	IGNORED_STALE: "ignored_stale",
	DEFERRED: "deferred",
	UNKNOWN_INTENT: "unknown_intent",
} as const;
export type TTransitionOutcome = (typeof TRANSITION_OUTCOME)[keyof typeof TRANSITION_OUTCOME];

export const WEBHOOK_OUTCOME = {
	...TRANSITION_OUTCOME,
	DUPLICATE_EVENT: "duplicate_event",
} as const;
export type TWebhookOutcome = (typeof WEBHOOK_OUTCOME)[keyof typeof WEBHOOK_OUTCOME];

export const WEBHOOK_REJECTION = {
	SIGNATURE_MISSING: "signature_missing",
	SIGNATURE_INVALID: "signature_invalid",
	TIMESTAMP_OUT_OF_TOLERANCE: "timestamp_out_of_tolerance",
	PAYLOAD_INVALID: "payload_invalid",
} as const;
export type TWebhookRejection = (typeof WEBHOOK_REJECTION)[keyof typeof WEBHOOK_REJECTION];

export const OUTBOX_TOPIC = {
	PAYMENT_CAPTURED: "ledger.payment_captured",
	PAYMENT_REFUNDED: "ledger.payment_refunded",
} as const;
export type TOutboxTopic = (typeof OUTBOX_TOPIC)[keyof typeof OUTBOX_TOPIC];
