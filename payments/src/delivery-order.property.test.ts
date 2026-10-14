import { OUTBOX_TOPIC, PROVIDER, type TPaymentStatus, type TProvider } from "@lr/contracts";
import { manualClock } from "@lr/shared";
import type { TDatabase } from "@lr/shared/db";
import { A } from "@mobily/ts-belt";
import { eq } from "drizzle-orm";
import fc from "fast-check";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { outboxMessages } from "./db/schema";
import { createPaymentIntent, findIntentByOrderRef } from "./intents";
import { receiveWebhook } from "./receive-webhook";
import {
	ewalletBody,
	openPaymentsTestDatabase,
	paymentsDeps,
	qrisBody,
	signedRequest,
	TEST_EVENT_KIND,
	type TTestEvent,
} from "./test-support";

const clock = manualClock(new Date("2026-10-08T01:00:00Z"));
const MINUTE = 60_000;
let database: TDatabase;
let run = 0;

const EXPIRY = { NONE: "none", BEFORE: "before", AFTER: "after" } as const;
type TExpiry = (typeof EXPIRY)[keyof typeof EXPIRY];

type TOutcome = {
	readonly status: TPaymentStatus | undefined;
	readonly amountPaid: number | undefined;
	readonly amountRefunded: number | undefined;
	readonly captured: number;
	readonly refunded: number;
	readonly messages: number;
};

type TKeyedEvent = {
	readonly event: TTestEvent;
	readonly key: number;
};

type TScenario = {
	readonly provider: TProvider;
	readonly amount: number;
	readonly expiry: TExpiry;
	readonly refundShares: ReadonlyArray<number>;
};

const scenarioArb: fc.Arbitrary<TScenario> = fc.record({
	provider: fc.constantFrom(PROVIDER.QRIS, PROVIDER.EWALLET),
	amount: fc.integer({ min: 10_000, max: 5_000_000 }),
	expiry: fc.constantFrom<TExpiry>(EXPIRY.NONE, EXPIRY.BEFORE, EXPIRY.AFTER),
	refundShares: fc.array(fc.integer({ min: 1, max: 50 }), { maxLength: 2 }),
});

const eventsFor = (scenario: TScenario, orderRef: string, suffix: string): ReadonlyArray<TTestEvent> => {
	const base = clock.now().getTime();
	const at = (minutes: number): Date => new Date(base + minutes * MINUTE);
	const make = (id: string, kind: TTestEvent["kind"], amount: number, minutes: number): TTestEvent => ({
		eventId: `${orderRef}-${id}-${suffix}`,
		kind,
		orderRef,
		txnId: `${orderRef}-${id}`,
		amount,
		at: at(minutes),
	});
	const expiry =
		scenario.expiry === EXPIRY.NONE
			? []
			: [make("exp", TEST_EVENT_KIND.EXPIRED, scenario.amount, scenario.expiry === EXPIRY.BEFORE ? 1 : 3)];
	const refunds = A.mapWithIndex(
		scenario.refundShares,
		(index, share): TTestEvent =>
			make(
				`ref${index}`,
				TEST_EVENT_KIND.REFUNDED,
				Math.max(1, Math.floor((scenario.amount * share) / 100)),
				5 + index,
			),
	);
	return A.sortBy(
		[make("pay", TEST_EVENT_KIND.PAID, scenario.amount, 2), ...expiry, ...refunds],
		(event): number => event.at.getTime(),
	);
};

const deliverAll = async (provider: TProvider, events: ReadonlyArray<TTestEvent>): Promise<void> =>
	A.reduce(events, Promise.resolve(), async (previous, event): Promise<void> => {
		await previous;
		clock.advance(1_000);
		const body = provider === PROVIDER.QRIS ? qrisBody(event) : ewalletBody(event);
		await receiveWebhook(paymentsDeps(database, clock), provider, signedRequest(provider, body, clock.now()));
	});

const outcomeOf = async (orderRef: string): Promise<TOutcome> => {
	const intent = await findIntentByOrderRef(database.db, orderRef);
	const messages = await database.db
		.select()
		.from(outboxMessages)
		.where(eq(outboxMessages.aggregateId, String(intent?.id)));
	const total = (topic: string, field: string): number =>
		A.reduce(
			A.filter(messages, (message): boolean => message.topic === topic),
			0,
			(sum, message): number => sum + Number(message.payload[field]),
		);
	return {
		status: intent?.status,
		amountPaid: intent?.amountPaid,
		amountRefunded: intent?.amountRefunded,
		captured: total(OUTBOX_TOPIC.PAYMENT_CAPTURED, "gross"),
		refunded: total(OUTBOX_TOPIC.PAYMENT_REFUNDED, "amount"),
		messages: messages.length,
	};
};

beforeAll(async (): Promise<void> => {
	database = await openPaymentsTestDatabase();
});

afterAll(async (): Promise<void> => {
	await database.close();
});

describe("delivery order", (): void => {
	it("ends in the same state and ledger effects whatever order and however often events arrive", async (): Promise<void> => {
		await fc.assert(
			fc.asyncProperty(
				scenarioArb,
				fc.integer(),
				fc.array(fc.nat(10), { maxLength: 3 }),
				async (scenario, seed, repeats): Promise<void> => {
					run += 1;
					const reference = `PO-${run}-A`;
					const shuffled = `PO-${run}-B`;
					const expiresAt = new Date(clock.now().getTime() + 30 * MINUTE);
					const input = {
						provider: scenario.provider,
						amount: scenario.amount,
						allowPartial: false,
						customerLabel: null,
						expiresAt,
					};
					await createPaymentIntent(database.db, { ...input, orderRef: reference }, clock);
					await createPaymentIntent(database.db, { ...input, orderRef: shuffled }, clock);
					await deliverAll(scenario.provider, eventsFor(scenario, reference, "a"));
					const events = eventsFor(scenario, shuffled, "b");
					const withRepeats = [
						...events,
						...A.filterMap(repeats, (index): TTestEvent | undefined => events[index % events.length]),
					];
					const permuted = A.sortBy(
						A.mapWithIndex(
							withRepeats,
							(index: number, event: TTestEvent): TKeyedEvent => ({
								event,
								key: Math.imul(seed ^ (index * 2654435761), 2246822519),
							}),
						),
						(entry: TKeyedEvent): number => entry.key,
					);
					await deliverAll(
						scenario.provider,
						A.map(permuted, (entry: TKeyedEvent): TTestEvent => entry.event),
					);
					expect(await outcomeOf(shuffled)).toEqual(await outcomeOf(reference));
				},
			),
			{ numRuns: 25 },
		);
	});
});
