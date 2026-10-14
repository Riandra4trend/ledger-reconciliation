export const MATCH_SCOPE = {
	BANK: "bank",
	SETTLEMENT: "settlement",
} as const;
export type TMatchScope = (typeof MATCH_SCOPE)[keyof typeof MATCH_SCOPE];

export const MATCH_TIER = {
	REFERENCE: "reference",
	RULE: "rule",
	FUZZY: "fuzzy",
	SUBSET: "subset",
	MANUAL: "manual",
} as const;
export type TMatchTier = (typeof MATCH_TIER)[keyof typeof MATCH_TIER];

export const MATCH_STATUS = {
	SUGGESTED: "suggested",
	CONFIRMED: "confirmed",
	REJECTED: "rejected",
} as const;
export type TMatchStatus = (typeof MATCH_STATUS)[keyof typeof MATCH_STATUS];

export const MEMBER_TYPE = {
	STATEMENT_LINE: "statement_line",
	SETTLEMENT_BATCH: "settlement_batch",
	SETTLEMENT_LINE: "settlement_line",
	CAPTURE: "capture",
} as const;
export type TMemberType = (typeof MEMBER_TYPE)[keyof typeof MEMBER_TYPE];

export const ITEM_KIND = {
	SETTLEMENT_BATCH: "settlement_batch",
	CAPTURE: "capture",
} as const;
export type TItemKind = (typeof ITEM_KIND)[keyof typeof ITEM_KIND];

export const REASON_CODE = {
	REFERENCE_EXACT: "reference_exact",
	AMOUNT_EXACT: "amount_exact",
	AMOUNT_NET_OF_FEE: "amount_net_of_fee",
	AMOUNT_DIFFERS: "amount_differs",
	AMOUNT_WITHIN_TOLERANCE: "amount_within_tolerance",
	DATE_IN_WINDOW: "date_in_window",
	CUTOFF_WINDOW: "cutoff_window",
	WINDOW_ADJUSTED: "window_adjusted",
	SUBSET_SUM: "subset_sum",
	UNIQUE_CANDIDATE: "unique_candidate",
	AMBIGUOUS: "ambiguous",
	MANUAL: "manual",
} as const;
export type TReasonCode = (typeof REASON_CODE)[keyof typeof REASON_CODE];

export const EXCEPTION_KIND = {
	UNMATCHED: "unmatched",
	AMOUNT_MISMATCH: "amount_mismatch",
	DUPLICATE: "duplicate",
	LATE: "late",
} as const;
export type TExceptionKind = (typeof EXCEPTION_KIND)[keyof typeof EXCEPTION_KIND];

export const EXCEPTION_STATUS = {
	OPEN: "open",
	ASSIGNED: "assigned",
	RESOLVED: "resolved",
} as const;
export type TExceptionStatus = (typeof EXCEPTION_STATUS)[keyof typeof EXCEPTION_STATUS];

export const EXCEPTION_VIEW = {
	ACTIVE: "active",
	ALL: "all",
} as const;
export type TExceptionView = TExceptionStatus | (typeof EXCEPTION_VIEW)[keyof typeof EXCEPTION_VIEW];

export const EXCEPTION_SUBJECT = {
	STATEMENT_LINE: "statement_line",
	SETTLEMENT_LINE: "settlement_line",
	SETTLEMENT_BATCH: "settlement_batch",
	CAPTURE: "capture",
	MATCH_GROUP: "match_group",
} as const;
export type TExceptionSubject = (typeof EXCEPTION_SUBJECT)[keyof typeof EXCEPTION_SUBJECT];

export const RESOLUTION_ACTION = {
	RECORD_UNIDENTIFIED_RECEIPT: "record_unidentified_receipt",
	RECORD_BANK_CHARGE: "record_bank_charge",
	RECORD_MISSING_CAPTURE: "record_missing_capture",
	ACCEPT_AS_FEE: "accept_as_fee",
	CLAIM_FROM_PROVIDER: "claim_from_provider",
	REFUND_CUSTOMER: "refund_customer",
	RETURN_TO_PROVIDER: "return_to_provider",
	WRITE_OFF: "write_off",
	MATCHED: "matched",
} as const;
export type TResolutionAction = (typeof RESOLUTION_ACTION)[keyof typeof RESOLUTION_ACTION];

export const STATEMENT_FORMAT = {
	CSV: "csv",
	MT940: "mt940",
} as const;
export type TStatementFormat = (typeof STATEMENT_FORMAT)[keyof typeof STATEMENT_FORMAT];

export const LINE_STATE = {
	MATCHED: "matched",
	SUGGESTED: "suggested",
	EXCEPTION: "exception",
	UNMATCHED: "unmatched",
} as const;
export type TLineState = (typeof LINE_STATE)[keyof typeof LINE_STATE];

export const AGEING_BUCKET = {
	DAYS_0_1: "0_1",
	DAYS_2_3: "2_3",
	DAYS_4_7: "4_7",
	DAYS_8_PLUS: "8_plus",
} as const;
export type TAgeingBucket = (typeof AGEING_BUCKET)[keyof typeof AGEING_BUCKET];

export const AGEING_BUCKETS: ReadonlyArray<TAgeingBucket> = [
	AGEING_BUCKET.DAYS_0_1,
	AGEING_BUCKET.DAYS_2_3,
	AGEING_BUCKET.DAYS_4_7,
	AGEING_BUCKET.DAYS_8_PLUS,
];

const EXCEPTION_NUMBER_PREFIX = "EX-";
const EXCEPTION_NUMBER_DIGITS = 5;

export const exceptionNumber = (id: number): string =>
	`${EXCEPTION_NUMBER_PREFIX}${String(id).padStart(EXCEPTION_NUMBER_DIGITS, "0")}`;
