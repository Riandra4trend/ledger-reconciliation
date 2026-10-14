import {
	EXCEPTION_KIND,
	exceptionNumber,
	PROVIDER,
	RESOLUTION_ACTION,
	type TExceptionKind,
	type TProvider,
	type TResolutionAction,
} from "@lr/contracts";

const PROVIDER_NAME: Readonly<Record<TProvider, string>> = {
	[PROVIDER.QRIS]: "QRIS Demo Acquirer",
	[PROVIDER.VA]: "Bank Demo virtual account",
	[PROVIDER.EWALLET]: "Dompet Demo e-wallet",
};

const EXCEPTION_NAME: Readonly<Record<TExceptionKind, string>> = {
	[EXCEPTION_KIND.UNMATCHED]: "unmatched item",
	[EXCEPTION_KIND.AMOUNT_MISMATCH]: "amount mismatch",
	[EXCEPTION_KIND.DUPLICATE]: "duplicate",
	[EXCEPTION_KIND.LATE]: "late settlement",
};

const RESOLUTION_NAME: Readonly<Record<TResolutionAction, string>> = {
	[RESOLUTION_ACTION.RECORD_UNIDENTIFIED_RECEIPT]: "recorded as an unidentified receipt",
	[RESOLUTION_ACTION.RECORD_BANK_CHARGE]: "recorded as a bank charge",
	[RESOLUTION_ACTION.RECORD_MISSING_CAPTURE]: "recorded the missing payment capture",
	[RESOLUTION_ACTION.ACCEPT_AS_FEE]: "accepted as a provider fee",
	[RESOLUTION_ACTION.CLAIM_FROM_PROVIDER]: "claimed from the provider",
	[RESOLUTION_ACTION.REFUND_CUSTOMER]: "refund approved for the customer",
	[RESOLUTION_ACTION.RETURN_TO_PROVIDER]: "held for return to the provider",
	[RESOLUTION_ACTION.WRITE_OFF]: "written off",
	[RESOLUTION_ACTION.MATCHED]: "cleared by a confirmed match",
};

const PLURAL = "s";

export const RECON_MESSAGE = {
	SETTLEMENT_BATCH: (provider: TProvider, batchId: string, lines: number): string =>
		`${PROVIDER_NAME[provider]} settlement ${batchId} (${lines} transactions)`,
	BANK_RECEIPT: (provider: TProvider, items: number): string =>
		`Bank receipt from ${PROVIDER_NAME[provider]} matched to ${items} ledger item${items === 1 ? "" : PLURAL}`,
	RESOLUTION: (exceptionId: number, kind: TExceptionKind, action: TResolutionAction): string =>
		`Exception ${exceptionNumber(exceptionId)} (${EXCEPTION_NAME[kind]}): ${RESOLUTION_NAME[action]}`,
} as const;
