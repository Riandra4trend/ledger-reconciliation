export const ACCOUNT_TYPE = {
	ASSET: "asset",
	LIABILITY: "liability",
	EQUITY: "equity",
	REVENUE: "revenue",
	EXPENSE: "expense",
} as const;
export type TAccountType = (typeof ACCOUNT_TYPE)[keyof typeof ACCOUNT_TYPE];

export const ACCOUNT_CODE = {
	BANK_OPERATING: "1101",
	CASH_IN_TRANSIT: "1110",
	CLEARING_QRIS: "1121",
	CLEARING_VA: "1122",
	CLEARING_EWALLET: "1123",
	PROVIDER_CLAIMS: "1150",
	FEE_VARIANCE: "1160",
	CUSTOMER_DEPOSITS: "2101",
	REFUNDS_PAYABLE: "2102",
	SUSPENSE_RECEIPTS: "2190",
	OPENING_EQUITY: "3101",
	SALES: "4101",
	SALES_REFUNDS: "4102",
	MDR_QRIS: "5101",
	MDR_VA: "5102",
	MDR_EWALLET: "5103",
	BANK_CHARGES: "5190",
	WRITE_OFFS: "5199",
} as const;
export type TAccountCode = (typeof ACCOUNT_CODE)[keyof typeof ACCOUNT_CODE];

export const JOURNAL_KIND = {
	OPENING_BALANCE: "opening_balance",
	PAYMENT_CAPTURED: "payment_captured",
	PAYMENT_REFUNDED: "payment_refunded",
	SETTLEMENT_BATCH: "settlement_batch",
	BANK_RECEIPT: "bank_receipt",
	EXCEPTION_RESOLUTION: "exception_resolution",
	REVERSAL: "reversal",
	MANUAL: "manual",
} as const;
export type TJournalKind = (typeof JOURNAL_KIND)[keyof typeof JOURNAL_KIND];

export const SOURCE_TYPE = {
	PAYMENT_CAPTURE: "payment_capture",
	PAYMENT_REFUND: "payment_refund",
	SETTLEMENT_BATCH: "settlement_batch",
	MATCH_GROUP: "match_group",
	EXCEPTION: "exception",
	JOURNAL: "journal",
	OPENING: "opening",
} as const;
export type TSourceType = (typeof SOURCE_TYPE)[keyof typeof SOURCE_TYPE];

export const BALANCE_SIDE = {
	DEBIT: "debit",
	CREDIT: "credit",
} as const;
export type TBalanceSide = (typeof BALANCE_SIDE)[keyof typeof BALANCE_SIDE];

const JOURNAL_NUMBER_PREFIX = "JE-";
const JOURNAL_NUMBER_DIGITS = 6;
const ZERO = "0";

export const journalNumber = (id: number): string =>
	`${JOURNAL_NUMBER_PREFIX}${String(id).padStart(JOURNAL_NUMBER_DIGITS, ZERO)}`;

export const parseJournalNumber = (text: string): number | null => {
	const digits = text.trim().toUpperCase().replace(JOURNAL_NUMBER_PREFIX, "");
	const id = Number(digits);
	return digits.length > 0 && Number.isSafeInteger(id) && id > 0 ? id : null;
};
