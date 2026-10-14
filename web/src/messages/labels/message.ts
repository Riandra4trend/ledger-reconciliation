import {
	AGEING_BUCKET,
	CHANNEL,
	EXCEPTION_KIND,
	EXCEPTION_STATUS,
	EXCEPTION_SUBJECT,
	JOURNAL_KIND,
	LINE_STATE,
	MATCH_TIER,
	PAYMENT_STATUS,
	PROVIDER,
	RESOLUTION_ACTION,
	type TAgeingBucket,
	type TChannel,
	type TExceptionKind,
	type TExceptionStatus,
	type TExceptionSubject,
	type TJournalKind,
	type TLineState,
	type TMatchTier,
	type TPaymentStatus,
	type TProvider,
	type TResolutionAction,
} from "@lr/contracts";

export const PROVIDER_LABEL: Readonly<Record<TProvider, string>> = {
	[PROVIDER.QRIS]: "QRIS Demo Acquirer",
	[PROVIDER.VA]: "Bank Demo VA",
	[PROVIDER.EWALLET]: "Dompet Demo",
};

export const CHANNEL_LABEL: Readonly<Record<TChannel, string>> = {
	[CHANNEL.QRIS]: "QRIS",
	[CHANNEL.VIRTUAL_ACCOUNT]: "Virtual account",
	[CHANNEL.EWALLET]: "E-wallet",
};

export const TIER_LABEL: Readonly<Record<TMatchTier, string>> = {
	[MATCH_TIER.REFERENCE]: "Exact reference",
	[MATCH_TIER.RULE]: "Cut-off rule",
	[MATCH_TIER.FUZZY]: "Amount and date",
	[MATCH_TIER.SUBSET]: "Batch subset-sum",
	[MATCH_TIER.MANUAL]: "Manual",
};

export const LINE_STATE_LABEL: Readonly<Record<TLineState, string>> = {
	[LINE_STATE.MATCHED]: "Matched",
	[LINE_STATE.SUGGESTED]: "Suggested",
	[LINE_STATE.EXCEPTION]: "Exception",
	[LINE_STATE.UNMATCHED]: "Unmatched",
};

export const EXCEPTION_KIND_LABEL: Readonly<Record<TExceptionKind, string>> = {
	[EXCEPTION_KIND.UNMATCHED]: "Unmatched",
	[EXCEPTION_KIND.AMOUNT_MISMATCH]: "Amount mismatch",
	[EXCEPTION_KIND.DUPLICATE]: "Duplicate",
	[EXCEPTION_KIND.LATE]: "Late settlement",
};

export const EXCEPTION_STATUS_LABEL: Readonly<Record<TExceptionStatus, string>> = {
	[EXCEPTION_STATUS.OPEN]: "Open",
	[EXCEPTION_STATUS.ASSIGNED]: "Assigned",
	[EXCEPTION_STATUS.RESOLVED]: "Resolved",
};

export const SUBJECT_LABEL: Readonly<Record<TExceptionSubject, string>> = {
	[EXCEPTION_SUBJECT.STATEMENT_LINE]: "Bank statement line",
	[EXCEPTION_SUBJECT.SETTLEMENT_LINE]: "Settlement report line",
	[EXCEPTION_SUBJECT.SETTLEMENT_BATCH]: "Settlement batch",
	[EXCEPTION_SUBJECT.CAPTURE]: "Captured payment",
	[EXCEPTION_SUBJECT.MATCH_GROUP]: "Bank match",
};

export const RESOLUTION_LABEL: Readonly<Record<TResolutionAction, string>> = {
	[RESOLUTION_ACTION.RECORD_UNIDENTIFIED_RECEIPT]: "Record as unidentified receipt",
	[RESOLUTION_ACTION.RECORD_BANK_CHARGE]: "Record as bank charge",
	[RESOLUTION_ACTION.RECORD_MISSING_CAPTURE]: "Record the missing payment",
	[RESOLUTION_ACTION.ACCEPT_AS_FEE]: "Accept as provider fee",
	[RESOLUTION_ACTION.CLAIM_FROM_PROVIDER]: "Claim from the provider",
	[RESOLUTION_ACTION.REFUND_CUSTOMER]: "Approve refund to customer",
	[RESOLUTION_ACTION.RETURN_TO_PROVIDER]: "Hold for return to sender",
	[RESOLUTION_ACTION.WRITE_OFF]: "Write off",
	[RESOLUTION_ACTION.MATCHED]: "Cleared by a confirmed match",
};

export const RESOLUTION_HINT: Readonly<Record<TResolutionAction, string>> = {
	[RESOLUTION_ACTION.RECORD_UNIDENTIFIED_RECEIPT]:
		"Books the money to suspense until the payer is identified.",
	[RESOLUTION_ACTION.RECORD_BANK_CHARGE]: "Books the debit as a bank charge expense.",
	[RESOLUTION_ACTION.RECORD_MISSING_CAPTURE]:
		"Records the sale the provider settled but no webhook reported.",
	[RESOLUTION_ACTION.ACCEPT_AS_FEE]: "Treats the difference as a fee of this channel.",
	[RESOLUTION_ACTION.CLAIM_FROM_PROVIDER]: "Moves the difference to a claim receivable from the provider.",
	[RESOLUTION_ACTION.REFUND_CUSTOMER]: "Moves the customer's extra payment to refunds payable.",
	[RESOLUTION_ACTION.RETURN_TO_PROVIDER]: "Holds the extra money as payable until it is sent back.",
	[RESOLUTION_ACTION.WRITE_OFF]: "Expenses the difference as a reconciliation write-off.",
	[RESOLUTION_ACTION.MATCHED]: "The item was later matched; the match journal cleared it.",
};

export const JOURNAL_KIND_LABEL: Readonly<Record<TJournalKind, string>> = {
	[JOURNAL_KIND.OPENING_BALANCE]: "Opening balance",
	[JOURNAL_KIND.PAYMENT_CAPTURED]: "Payment captured",
	[JOURNAL_KIND.PAYMENT_REFUNDED]: "Payment refunded",
	[JOURNAL_KIND.SETTLEMENT_BATCH]: "Settlement batch",
	[JOURNAL_KIND.BANK_RECEIPT]: "Bank receipt",
	[JOURNAL_KIND.EXCEPTION_RESOLUTION]: "Exception resolution",
	[JOURNAL_KIND.REVERSAL]: "Reversal",
	[JOURNAL_KIND.MANUAL]: "Manual journal",
};

export const PAYMENT_STATUS_LABEL: Readonly<Record<TPaymentStatus, string>> = {
	[PAYMENT_STATUS.PENDING]: "Pending",
	[PAYMENT_STATUS.PARTIALLY_PAID]: "Partially paid",
	[PAYMENT_STATUS.PAID]: "Paid",
	[PAYMENT_STATUS.EXPIRED]: "Expired",
	[PAYMENT_STATUS.FAILED]: "Failed",
	[PAYMENT_STATUS.REFUNDED]: "Refunded",
};

export const AGEING_BUCKET_LABEL: Readonly<Record<TAgeingBucket, string>> = {
	[AGEING_BUCKET.DAYS_0_1]: "0-1 days",
	[AGEING_BUCKET.DAYS_2_3]: "2-3 days",
	[AGEING_BUCKET.DAYS_4_7]: "4-7 days",
	[AGEING_BUCKET.DAYS_8_PLUS]: "8+ days",
};
