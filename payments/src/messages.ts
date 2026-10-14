import { PROVIDER, type TProvider } from "@lr/contracts";

export const PROVIDER_NAME: Readonly<Record<TProvider, string>> = {
	[PROVIDER.QRIS]: "QRIS Demo Acquirer",
	[PROVIDER.VA]: "Bank Demo virtual account",
	[PROVIDER.EWALLET]: "Dompet Demo e-wallet",
};

export const PAYMENT_MESSAGE = {
	CAPTURED: (orderRef: string, provider: TProvider): string =>
		`Payment for ${orderRef} captured via ${PROVIDER_NAME[provider]}`,
	REFUNDED: (orderRef: string, provider: TProvider): string =>
		`Refund for ${orderRef} via ${PROVIDER_NAME[provider]}`,
} as const;
