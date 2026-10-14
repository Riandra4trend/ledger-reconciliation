import type { TPaymentEventType, TPaymentStatus, TTransitionOutcome, TWebhookOutcome } from "../keys/payment";
import type { TProvider } from "../keys/provider";
import type { TPage } from "./api";
import type { TJournalSummaryWire } from "./ledger";

export type TPaymentIntentWire = {
	readonly id: number;
	readonly orderRef: string;
	readonly provider: TProvider;
	readonly amount: number;
	readonly status: TPaymentStatus;
	readonly amountPaid: number;
	readonly amountRefunded: number;
	readonly vaNumber: string | null;
	readonly customerLabel: string | null;
	readonly expiresAt: string;
	readonly createdAt: string;
	readonly updatedAt: string;
};

export type TPaymentEventWire = {
	readonly id: number;
	readonly eventType: TPaymentEventType;
	readonly fromStatus: TPaymentStatus;
	readonly toStatus: TPaymentStatus;
	readonly outcome: TTransitionOutcome;
	readonly amount: number | null;
	readonly occurredAt: string;
	readonly recordedAt: string;
};

export type TDeliveryWire = {
	readonly id: number;
	readonly eventId: string;
	readonly eventType: TPaymentEventType;
	readonly outcome: TWebhookOutcome;
	readonly attempts: number;
	readonly signedAt: string;
	readonly receivedAt: string;
};

export type TPaymentDetailWire = {
	readonly intent: TPaymentIntentWire;
	readonly events: ReadonlyArray<TPaymentEventWire>;
	readonly deliveries: ReadonlyArray<TDeliveryWire>;
	readonly journals: ReadonlyArray<TJournalSummaryWire>;
};

export type TPaymentPageWire = TPage<TPaymentIntentWire> & {
	readonly statusCounts: Readonly<Record<string, number>>;
};

export type TRejectionCountWire = {
	readonly provider: string;
	readonly reason: string;
	readonly count: number;
};

export type TWebhookStatsWire = {
	readonly delivered: number;
	readonly duplicates: number;
	readonly deferred: number;
	readonly orphans: number;
	readonly rejections: ReadonlyArray<TRejectionCountWire>;
};
