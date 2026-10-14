import { ACCOUNT_CODE, JOURNAL_KIND, PROVIDER, SOURCE_TYPE } from "@lr/contracts";
import { journalsBySource } from "@lr/ledger";
import { postingPairs } from "@lr/ledger/testing";
import { manualClock, silentLogger } from "@lr/shared";
import type { TDatabase } from "@lr/shared/db";
import { eq, isNull } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { outboxMessages, type TOutboxRow } from "./db/schema";
import { createPaymentIntent } from "./intents";
import { captureSourceId, ledgerPublisher } from "./outbox/ledger-publisher";
import { relayOutbox, type TRelayDeps } from "./outbox/relay";
import { receiveWebhook } from "./receive-webhook";
import {
	openPaymentsTestDatabase,
	paymentsDeps,
	qrisBody,
	signedRequest,
	TEST_EVENT_KIND,
	type TTestEvent,
} from "./test-support";

const clock = manualClock(new Date("2026-10-07T04:00:00Z"));
let database: TDatabase;

const pay = async (
	orderRef: string,
	amount: number,
	kind: TTestEvent["kind"] = TEST_EVENT_KIND.PAID,
): Promise<void> => {
	const event: TTestEvent = {
		eventId: `${orderRef}-${kind}`,
		kind,
		orderRef,
		txnId: `TX-${orderRef}-${kind}`,
		amount,
		at: clock.now(),
	};
	clock.advance(1_000);
	await receiveWebhook(
		paymentsDeps(database, clock),
		PROVIDER.QRIS,
		signedRequest(PROVIDER.QRIS, qrisBody(event), clock.now()),
	);
};

const relayDeps = (): TRelayDeps => ({ db: database.db, clock, logger: silentLogger });

const pendingCount = async (): Promise<number> =>
	(await database.db.select().from(outboxMessages).where(isNull(outboxMessages.publishedAt))).length;

beforeAll(async (): Promise<void> => {
	database = await openPaymentsTestDatabase();
	const expiresAt = new Date(clock.now().getTime() + 3_600_000);
	const intent = { provider: PROVIDER.QRIS, allowPartial: false, customerLabel: null, expiresAt };
	await createPaymentIntent(database.db, { ...intent, orderRef: "INV-OB-0001", amount: 250_000 }, clock);
	await createPaymentIntent(database.db, { ...intent, orderRef: "INV-OB-0002", amount: 80_000 }, clock);
});

afterAll(async (): Promise<void> => {
	await database.close();
});

describe("transactional outbox", (): void => {
	it("publishes a capture as a balanced journal against the provider clearing account", async (): Promise<void> => {
		await pay("INV-OB-0001", 250_000);
		const result = await relayOutbox(relayDeps(), ledgerPublisher(database.db, clock));
		expect(result).toEqual({ published: 1, failed: false });
		const [journal] = await journalsBySource(database.db, SOURCE_TYPE.PAYMENT_CAPTURE, [
			captureSourceId(PROVIDER.QRIS, "TX-INV-OB-0001-paid"),
		]);
		expect(journal?.kind).toBe(JOURNAL_KIND.PAYMENT_CAPTURED);
		expect(postingPairs(journal?.postings ?? [])).toEqual([
			[ACCOUNT_CODE.CLEARING_QRIS, 250_000],
			[ACCOUNT_CODE.SALES, -250_000],
		]);
	});

	it("posts exactly one journal when a relay crashes after publishing but before acknowledging", async (): Promise<void> => {
		await pay("INV-OB-0002", 80_000);
		const crashing = async (message: TOutboxRow): Promise<void> => {
			await ledgerPublisher(database.db, clock)(message);
			throw new Error("process killed before acknowledging");
		};
		expect(await relayOutbox(relayDeps(), crashing)).toEqual({ published: 0, failed: true });
		expect(await pendingCount()).toBe(1);
		expect(await relayOutbox(relayDeps(), ledgerPublisher(database.db, clock))).toEqual({
			published: 1,
			failed: false,
		});
		const journals = await journalsBySource(database.db, SOURCE_TYPE.PAYMENT_CAPTURE, [
			captureSourceId(PROVIDER.QRIS, "TX-INV-OB-0002-paid"),
		]);
		expect(journals.length).toBe(1);
	});

	it("stops at the first failure so later messages never overtake an earlier one", async (): Promise<void> => {
		await pay("INV-OB-0002", 30_000, TEST_EVENT_KIND.REFUNDED);
		await pay("INV-OB-0001", 50_000, TEST_EVENT_KIND.REFUNDED);
		const seen: Array<number> = [];
		const failing = async (message: TOutboxRow): Promise<void> => {
			seen.push(message.id);
			throw new Error("ledger unavailable");
		};
		expect(await relayOutbox(relayDeps(), failing)).toEqual({ published: 0, failed: true });
		expect(seen.length).toBe(1);
		const [first] = await database.db
			.select()
			.from(outboxMessages)
			.where(eq(outboxMessages.id, seen[0] ?? 0));
		expect(first?.attempts).toBe(1);
		expect(await relayOutbox(relayDeps(), ledgerPublisher(database.db, clock))).toEqual({
			published: 2,
			failed: false,
		});
	});
});
