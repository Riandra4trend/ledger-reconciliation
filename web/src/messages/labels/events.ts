import {
	PAYMENT_EVENT_TYPE,
	type TPaymentEventType,
	TRANSITION_OUTCOME,
	type TWebhookOutcome,
	WEBHOOK_OUTCOME,
	WEBHOOK_REJECTION,
} from "@lr/contracts";

export const EVENT_TYPE_LABEL: Readonly<Record<TPaymentEventType, string>> = {
	[PAYMENT_EVENT_TYPE.SUCCEEDED]: "Payment succeeded",
	[PAYMENT_EVENT_TYPE.FAILED]: "Payment failed",
	[PAYMENT_EVENT_TYPE.EXPIRED]: "Payment expired",
	[PAYMENT_EVENT_TYPE.REFUNDED]: "Refund succeeded",
};

export const OUTCOME_LABEL: Readonly<Record<TWebhookOutcome, string>> = {
	[TRANSITION_OUTCOME.APPLIED]: "Applied",
	[TRANSITION_OUTCOME.DUPLICATE_PAYMENT]: "Second payment held as customer credit",
	[TRANSITION_OUTCOME.DUPLICATE_TRANSACTION]: "Same transaction again, ignored",
	[TRANSITION_OUTCOME.IGNORED_STALE]: "Arrived after a later state, ignored",
	[TRANSITION_OUTCOME.DEFERRED]: "Parked until the payment arrives",
	[TRANSITION_OUTCOME.UNKNOWN_INTENT]: "No matching order",
	[WEBHOOK_OUTCOME.DUPLICATE_EVENT]: "Redelivery, de-duplicated",
};

export const REJECTION_LABEL: Readonly<Record<string, string>> = {
	[WEBHOOK_REJECTION.SIGNATURE_MISSING]: "No signature",
	[WEBHOOK_REJECTION.SIGNATURE_INVALID]: "Signature does not match",
	[WEBHOOK_REJECTION.TIMESTAMP_OUT_OF_TOLERANCE]: "Signed outside the accepted time window",
	[WEBHOOK_REJECTION.PAYLOAD_INVALID]: "Unreadable payload",
};
