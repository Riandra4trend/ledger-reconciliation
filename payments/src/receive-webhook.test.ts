import {
	ERROR_CODE,
	OUTBOX_TOPIC,
	PAYMENT_STATUS,
	PROVIDER,
	type TOutboxTopic,
	type TProvider,
	TRANSITION_OUTCOME,
	WEBHOOK_OUTCOME,
} from "@lr/contracts";
import { EAppError, manualClock } from "@lr/shared";
import type { TDatabase } from "@lr/shared/db";
import { A } from "@mobily/ts-belt";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { outboxMessages, type TOutboxRow, webhookInbox, webhookRejections } from "./db/schema";
import { createPaymentIntent, findIntentByOrderRef, type TPaymentIntent } from "./intents";
import { receiveWebhook, type TReceiveResult } from "./receive-webhook";
import {
	ewalletBody,
	openPaymentsTestDatabase,
	paymentsDeps,
	qrisBody,
	signedRequest,
	TEST_EVENT_KIND,
	type TTestEvent,
	vaBody,
} from "./test-support";

const START = new Date("2026-10-06T03:00:00Z");
const clock = manualClock(START);
let database: TDatabase;

const intent = (
	orderRef: string,
	provider: TProvider,
	amount: number,
	allowPartial = false,
): Promise<TPaymentIntent> =>
	createPaymentIntent(
		database.db,
		{
			orderRef,
			provider,
			amount,
			allowPartial,
			customerLabel: null,
			expiresAt: new Date(START.getTime() + 3_600_000),
		},
		clock,
	);

const event = (
	orderRef: string,
	eventId: string,
	kind: TTestEvent["kind"],
	amount: number,
	txnId = `TX-${eventId}`,
): TTestEvent => ({
	eventId,
	kind,
	orderRef,
	txnId,
	amount,
	at: clock.now(),
});

const deliver = (provider: TProvider, rawBody: string): Promise<TReceiveResult> =>
	receiveWebhook(paymentsDeps(database, clock), provider, signedRequest(provider, rawBody, clock.now()));

const outboxFor = async (intentId: number): Promise<ReadonlyArray<TOutboxRow>> =>
	database.db
		.select()
		.from(outboxMessages)
		.where(eq(outboxMessages.aggregateId, String(intentId)));

beforeAll(async (): Promise<void> => {
	database = await openPaymentsTestDatabase();
});

afterAll(async (): Promise<void> => {
	await database.close();
});

describe("receiveWebhook", (): void => {
	it("captures a verified payment once and writes one outbox message in the same transaction", async (): Promise<void> => {
		const created = await intent("INV-RW-0001", PROVIDER.QRIS, 152_000);
		const body = qrisBody(event("INV-RW-0001", "rw-1", TEST_EVENT_KIND.PAID, 152_000));
		const first = await deliver(PROVIDER.QRIS, body);
		const again = await deliver(PROVIDER.QRIS, body);
		expect(first).toMatchObject({ outcome: TRANSITION_OUTCOME.APPLIED, status: PAYMENT_STATUS.PAID });
		expect(again.outcome).toBe(WEBHOOK_OUTCOME.DUPLICATE_EVENT);
		const messages = await outboxFor(created.id);
		expect(A.map(messages, (message: TOutboxRow): TOutboxTopic => message.topic)).toEqual([
			OUTBOX_TOPIC.PAYMENT_CAPTURED,
		]);
		const [row] = await database.db.select().from(webhookInbox).where(eq(webhookInbox.eventId, "rw-1"));
		expect(row?.attempts).toBe(2);
	});

	it("records and refuses a stale replay without touching the inbox", async (): Promise<void> => {
		await intent("INV-RW-0002", PROVIDER.EWALLET, 87_500);
		const body = ewalletBody(event("INV-RW-0002", "rw-2", TEST_EVENT_KIND.PAID, 87_500));
		const stale = signedRequest(PROVIDER.EWALLET, body, new Date(clock.now().getTime() - 3_600_000));
		const refused = await receiveWebhook(paymentsDeps(database, clock), PROVIDER.EWALLET, stale).catch(
			(e: unknown): unknown => e,
		);
		expect(refused instanceof EAppError && refused.code).toBe(ERROR_CODE.TIMESTAMP_OUT_OF_TOLERANCE);
		expect(await database.db.select().from(webhookInbox).where(eq(webhookInbox.eventId, "rw-2"))).toEqual([]);
		expect((await database.db.select().from(webhookRejections)).length).toBeGreaterThan(0);
	});

	it("accumulates partial virtual account payments and keeps an overpayment as customer credit", async (): Promise<void> => {
		const created = await intent("INV-RW-0003", PROVIDER.VA, 500_000, true);
		const va = created.vaNumber ?? "";
		await deliver(PROVIDER.VA, vaBody(event("INV-RW-0003", "rw-3a", TEST_EVENT_KIND.PAID, 200_000), va));
		expect((await findIntentByOrderRef(database.db, "INV-RW-0003"))?.status).toBe(
			PAYMENT_STATUS.PARTIALLY_PAID,
		);
		await deliver(PROVIDER.VA, vaBody(event("INV-RW-0003", "rw-3b", TEST_EVENT_KIND.PAID, 350_000), va));
		const paid = await findIntentByOrderRef(database.db, "INV-RW-0003");
		expect(paid).toMatchObject({ status: PAYMENT_STATUS.PAID, amountPaid: 550_000 });
		const payloads = A.map(
			await outboxFor(created.id),
			(message): Record<string, unknown> => message.payload,
		);
		expect(payloads[1]).toMatchObject({ gross: 350_000, applied: 300_000, excess: 50_000 });
	});

	it("treats a second payment for a paid order as a duplicate held for the customer", async (): Promise<void> => {
		await intent("INV-RW-0004", PROVIDER.QRIS, 99_000);
		await deliver(PROVIDER.QRIS, qrisBody(event("INV-RW-0004", "rw-4a", TEST_EVENT_KIND.PAID, 99_000)));
		const second = await deliver(
			PROVIDER.QRIS,
			qrisBody(event("INV-RW-0004", "rw-4b", TEST_EVENT_KIND.PAID, 99_000)),
		);
		expect(second.outcome).toBe(TRANSITION_OUTCOME.DUPLICATE_PAYMENT);
	});

	it("parks a refund that arrives before its payment and applies it once the payment lands", async (): Promise<void> => {
		const created = await intent("INV-RW-0005", PROVIDER.EWALLET, 120_000);
		const refund = await deliver(
			PROVIDER.EWALLET,
			ewalletBody(event("INV-RW-0005", "rw-5r", TEST_EVENT_KIND.REFUNDED, 120_000, "RF-5")),
		);
		expect(refund.outcome).toBe(TRANSITION_OUTCOME.DEFERRED);
		const paid = await deliver(
			PROVIDER.EWALLET,
			ewalletBody(event("INV-RW-0005", "rw-5p", TEST_EVENT_KIND.PAID, 120_000)),
		);
		expect(paid).toMatchObject({ replayedDeferred: 1 });
		expect((await findIntentByOrderRef(database.db, "INV-RW-0005"))?.status).toBe(PAYMENT_STATUS.REFUNDED);
		expect(A.map(await outboxFor(created.id), (message: TOutboxRow): TOutboxTopic => message.topic)).toEqual([
			OUTBOX_TOPIC.PAYMENT_CAPTURED,
			OUTBOX_TOPIC.PAYMENT_REFUNDED,
		]);
	});

	it("ignores an expiry that arrives after the payment, and accepts a payment after an expiry", async (): Promise<void> => {
		await intent("INV-RW-0006", PROVIDER.QRIS, 45_000);
		await deliver(PROVIDER.QRIS, qrisBody(event("INV-RW-0006", "rw-6p", TEST_EVENT_KIND.PAID, 45_000)));
		const late = await deliver(
			PROVIDER.QRIS,
			qrisBody(event("INV-RW-0006", "rw-6e", TEST_EVENT_KIND.EXPIRED, 45_000)),
		);
		expect(late).toMatchObject({ outcome: TRANSITION_OUTCOME.IGNORED_STALE, status: PAYMENT_STATUS.PAID });
		await intent("INV-RW-0007", PROVIDER.QRIS, 45_000);
		await deliver(PROVIDER.QRIS, qrisBody(event("INV-RW-0007", "rw-7e", TEST_EVENT_KIND.EXPIRED, 45_000)));
		const paid = await deliver(
			PROVIDER.QRIS,
			qrisBody(event("INV-RW-0007", "rw-7p", TEST_EVENT_KIND.PAID, 45_000)),
		);
		expect(paid.status).toBe(PAYMENT_STATUS.PAID);
	});

	it("acknowledges an event for an unknown order without moving money", async (): Promise<void> => {
		const orphan = await deliver(
			PROVIDER.QRIS,
			qrisBody(event("INV-NOPE", "rw-8", TEST_EVENT_KIND.PAID, 10_000)),
		);
		expect(orphan).toMatchObject({ outcome: TRANSITION_OUTCOME.UNKNOWN_INTENT, intentId: null });
	});
});
