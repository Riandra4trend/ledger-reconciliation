import { PROVIDER, type TProvider } from "@lr/contracts";
import { installChartOfAccounts, LEDGER_MIGRATIONS } from "@lr/ledger";
import { silentLogger, type TClock } from "@lr/shared";
import type { TDatabase } from "@lr/shared/db";
import { createTestDatabase } from "@lr/shared/testing";
import { PAYMENT_MIGRATIONS } from "./db/migrations";
import { EWALLET_EVENT } from "./providers/ewallet";
import { QRIS_EVENT } from "./providers/qris";
import { PROVIDER_ADAPTERS, webhookPath } from "./providers/registry";
import type { TWebhookRequest } from "./providers/types";
import { toWibTimestamp, VA_FLAG } from "./providers/virtual-account";
import type { TPaymentsDeps } from "./receive-webhook";

export const TEST_SECRETS: Readonly<Record<TProvider, string>> = {
	[PROVIDER.QRIS]: "qris-test-secret-not-real",
	[PROVIDER.VA]: "va-test-secret-not-real",
	[PROVIDER.EWALLET]: "ewallet-test-secret-not-real",
};

export const TOLERANCE_SECONDS = 300;
const POST = "POST";
const CURRENCY = "IDR";
const WHOLE_RUPIAH = ".00";

export const TEST_EVENT_KIND = {
	PAID: "paid",
	EXPIRED: "expired",
	REFUNDED: "refunded",
} as const;
export type TTestEventKind = (typeof TEST_EVENT_KIND)[keyof typeof TEST_EVENT_KIND];

const QRIS_TYPE: Readonly<Record<TTestEventKind, string>> = {
	[TEST_EVENT_KIND.PAID]: QRIS_EVENT.COMPLETED,
	[TEST_EVENT_KIND.EXPIRED]: QRIS_EVENT.EXPIRED,
	[TEST_EVENT_KIND.REFUNDED]: QRIS_EVENT.REFUNDED,
};

const EWALLET_TYPE: Readonly<Record<TTestEventKind, string>> = {
	[TEST_EVENT_KIND.PAID]: EWALLET_EVENT.CHARGE_SUCCEEDED,
	[TEST_EVENT_KIND.EXPIRED]: EWALLET_EVENT.CHARGE_EXPIRED,
	[TEST_EVENT_KIND.REFUNDED]: EWALLET_EVENT.REFUND_SUCCEEDED,
};

export type TTestEvent = {
	readonly eventId: string;
	readonly kind: TTestEventKind;
	readonly orderRef: string;
	readonly txnId: string;
	readonly amount: number;
	readonly at: Date;
};

export const openPaymentsTestDatabase = async (): Promise<TDatabase> => {
	const database = await createTestDatabase([...LEDGER_MIGRATIONS, ...PAYMENT_MIGRATIONS]);
	await installChartOfAccounts(database.db);
	return database;
};

export const paymentsDeps = (database: TDatabase, clock: TClock): TPaymentsDeps => ({
	db: database.db,
	clock,
	logger: silentLogger,
	secrets: TEST_SECRETS,
	toleranceSeconds: TOLERANCE_SECONDS,
});

export const qrisBody = (event: TTestEvent): string =>
	JSON.stringify({
		id: event.eventId,
		type: QRIS_TYPE[event.kind],
		created: event.at.toISOString(),
		data: {
			merchant_ref: event.orderRef,
			transaction_id: event.txnId,
			...(event.kind === TEST_EVENT_KIND.REFUNDED ? { refund_id: event.txnId } : {}),
			amount: event.amount,
			currency: CURRENCY,
			paid_at: event.at.toISOString(),
		},
	});

export const ewalletBody = (event: TTestEvent): string =>
	JSON.stringify({
		id: event.eventId,
		event: EWALLET_TYPE[event.kind],
		created: event.at.toISOString(),
		data: { id: event.txnId, reference_id: event.orderRef, amount: event.amount },
	});

export const vaBody = (event: TTestEvent, vaNumber: string): string =>
	JSON.stringify({
		paymentRequestId: event.eventId,
		virtualAccountNo: vaNumber,
		trxId: event.orderRef,
		paidAmount: { value: `${event.amount}${WHOLE_RUPIAH}`, currency: CURRENCY },
		trxDateTime: toWibTimestamp(event.at),
		paymentFlagStatus: VA_FLAG.SUCCESS,
	});

export const signedRequest = (
	provider: TProvider,
	rawBody: string,
	signedAt: Date,
	secret: string = TEST_SECRETS[provider],
): TWebhookRequest => {
	const path = webhookPath(provider);
	return {
		method: POST,
		path,
		rawBody,
		headers: PROVIDER_ADAPTERS[provider].sign({ path, rawBody, secret, signedAt }),
	};
};
