import type { TProvider } from "@lr/contracts";

export type TMoneyEvent = {
	readonly txnId: string;
	readonly amount: number;
	readonly at: Date;
};

export type TPaymentPlan = {
	readonly orderRef: string;
	readonly provider: TProvider;
	readonly amount: number;
	readonly allowPartial: boolean;
	readonly payer: string;
	readonly createdAt: Date;
	readonly expiresAt: Date;
	readonly captures: ReadonlyArray<TMoneyEvent>;
	readonly refunds: ReadonlyArray<TMoneyEvent>;
	readonly expiredAt: Date | null;
	readonly webhookMissing: boolean;
	readonly orphan: boolean;
	readonly refundFirst: boolean;
	readonly truncatedBankText: boolean;
};

export type TPlannedPayment = TPaymentPlan & {
	readonly intentId: number | null;
	readonly vaNumber: string | null;
};

export const DELIVERY_KIND = {
	GENUINE: "genuine",
	RETRY: "retry",
	FORGED: "forged",
	STALE_REPLAY: "stale_replay",
} as const;
export type TDeliveryKind = (typeof DELIVERY_KIND)[keyof typeof DELIVERY_KIND];

export type TDelivery = {
	readonly at: Date;
	readonly signedAt: Date;
	readonly provider: TProvider;
	readonly body: string;
	readonly kind: TDeliveryKind;
};
