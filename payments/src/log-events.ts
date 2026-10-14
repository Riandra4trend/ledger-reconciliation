export const PAYMENT_LOG_EVENT = {
	WEBHOOK_ACCEPTED: "payments.webhook_accepted",
	WEBHOOK_REJECTED: "payments.webhook_rejected",
	OUTBOX_PUBLISHED: "payments.outbox_published",
	OUTBOX_FAILED: "payments.outbox_failed",
} as const;
