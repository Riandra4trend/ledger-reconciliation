import type { TPaymentEventType, TProvider, TWebhookRejection } from "@lr/contracts";

export type TWebhookHeaders = Readonly<Record<string, string | undefined>>;

export type TWebhookRequest = {
	readonly method: string;
	readonly path: string;
	readonly rawBody: string;
	readonly headers: TWebhookHeaders;
};

export type TPaymentEvent = {
	readonly provider: TProvider;
	readonly eventId: string;
	readonly type: TPaymentEventType;
	readonly orderRef: string | null;
	readonly vaNumber: string | null;
	readonly providerTxnId: string;
	readonly amount: number | null;
	readonly occurredAt: Date;
};

export type TVerification =
	| { readonly ok: true; readonly signedAt: Date }
	| { readonly ok: false; readonly reason: TWebhookRejection };

export type TVerifyInput = {
	readonly request: TWebhookRequest;
	readonly secret: string;
	readonly now: Date;
	readonly toleranceSeconds: number;
};

export type TSignInput = {
	readonly path: string;
	readonly rawBody: string;
	readonly secret: string;
	readonly signedAt: Date;
};

export type TProviderAdapter = {
	readonly provider: TProvider;
	readonly verify: (input: TVerifyInput) => TVerification;
	readonly parse: (rawBody: string) => TPaymentEvent | null;
	readonly sign: (input: TSignInput) => TWebhookHeaders;
};
