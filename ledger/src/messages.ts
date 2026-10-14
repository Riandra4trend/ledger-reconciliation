import { ACCOUNT_CODE, type TAccountCode } from "@lr/contracts";

export const ACCOUNT_NAME: Readonly<Record<TAccountCode, string>> = {
	[ACCOUNT_CODE.BANK_OPERATING]: "Bank Demo operating account",
	[ACCOUNT_CODE.CASH_IN_TRANSIT]: "Cash in transit from providers",
	[ACCOUNT_CODE.CLEARING_QRIS]: "Clearing: QRIS Demo Acquirer",
	[ACCOUNT_CODE.CLEARING_VA]: "Clearing: Bank Demo virtual accounts",
	[ACCOUNT_CODE.CLEARING_EWALLET]: "Clearing: Dompet Demo e-wallet",
	[ACCOUNT_CODE.PROVIDER_CLAIMS]: "Claims receivable from providers",
	[ACCOUNT_CODE.FEE_VARIANCE]: "Fee variance suspense",
	[ACCOUNT_CODE.CUSTOMER_DEPOSITS]: "Customer deposits and overpayments",
	[ACCOUNT_CODE.REFUNDS_PAYABLE]: "Refunds payable",
	[ACCOUNT_CODE.SUSPENSE_RECEIPTS]: "Unidentified receipts suspense",
	[ACCOUNT_CODE.OPENING_EQUITY]: "Opening balance equity",
	[ACCOUNT_CODE.SALES]: "Sales",
	[ACCOUNT_CODE.SALES_REFUNDS]: "Sales refunds",
	[ACCOUNT_CODE.MDR_QRIS]: "MDR fees: QRIS",
	[ACCOUNT_CODE.MDR_VA]: "Virtual account fees",
	[ACCOUNT_CODE.MDR_EWALLET]: "MDR fees: e-wallet",
	[ACCOUNT_CODE.BANK_CHARGES]: "Bank charges",
	[ACCOUNT_CODE.WRITE_OFFS]: "Reconciliation write-offs",
};

export const LEDGER_MESSAGE = {
	REVERSAL_OF: (journalNo: string, reason: string): string => `Reversal of ${journalNo}: ${reason}`,
	OPENING_BALANCE: "Opening balance of the operating account",
} as const;
