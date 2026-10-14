export const PROVIDER = {
	QRIS: "qris_demo",
	VA: "va_bank_demo",
	EWALLET: "ewallet_demo",
} as const;
export type TProvider = (typeof PROVIDER)[keyof typeof PROVIDER];

export const PROVIDERS: ReadonlyArray<TProvider> = [PROVIDER.QRIS, PROVIDER.VA, PROVIDER.EWALLET];

export const CHANNEL = {
	QRIS: "qris",
	VIRTUAL_ACCOUNT: "virtual_account",
	EWALLET: "ewallet",
} as const;
export type TChannel = (typeof CHANNEL)[keyof typeof CHANNEL];

export const SETTLEMENT_MODE = {
	DIRECT: "direct",
	BATCH: "batch",
} as const;
export type TSettlementMode = (typeof SETTLEMENT_MODE)[keyof typeof SETTLEMENT_MODE];

export const isProvider = (value: string): value is TProvider =>
	value === PROVIDER.QRIS || value === PROVIDER.VA || value === PROVIDER.EWALLET;
