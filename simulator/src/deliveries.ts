import { A } from "@mobily/ts-belt";
import { BODY_KIND, renderBody } from "./bodies";
import { SCENARIO } from "./config";
import { DELIVERY_KIND, type TDelivery, type TMoneyEvent, type TPlannedPayment } from "./plan-types";
import { createRandom, type TRandom } from "./random";

const SECOND = 1_000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DELIVERY_SEED_OFFSET = 7;
const FORGED_INDEXES: ReadonlyArray<number> = [41, 233, 517];
const REPLAYED_INDEXES: ReadonlyArray<number> = [97, 402];
const REPLAY_DELAY = 2 * HOUR;

const genuine = (
	random: TRandom,
	plan: TPlannedPayment,
	kind: (typeof BODY_KIND)[keyof typeof BODY_KIND],
	event: TMoneyEvent,
	delay = 0,
): TDelivery => {
	const at = new Date(event.at.getTime() + delay + random.int(2, 40) * SECOND);
	return {
		at,
		signedAt: at,
		provider: plan.provider,
		body: renderBody(plan, kind, event),
		kind: DELIVERY_KIND.GENUINE,
	};
};

const planDeliveries = (random: TRandom, plan: TPlannedPayment): ReadonlyArray<TDelivery> => {
	const firstRefund = plan.refunds[0];
	const payDelay =
		plan.refundFirst && firstRefund !== undefined
			? firstRefund.at.getTime() - (plan.captures[0]?.at.getTime() ?? 0) + HOUR
			: 0;
	const captures = plan.webhookMissing
		? []
		: A.map(
				plan.captures,
				(event: TMoneyEvent): TDelivery => genuine(random, plan, BODY_KIND.PAID, event, payDelay),
			);
	const refunds = A.map(
		plan.refunds,
		(event: TMoneyEvent): TDelivery => genuine(random, plan, BODY_KIND.REFUNDED, event),
	);
	const expired =
		plan.expiredAt === null
			? []
			: [
					genuine(random, plan, BODY_KIND.EXPIRED, {
						txnId: plan.orderRef,
						amount: plan.amount,
						at: plan.expiredAt,
					}),
				];
	return [...captures, ...refunds, ...expired];
};

const withRetries = (random: TRandom, deliveries: ReadonlyArray<TDelivery>): ReadonlyArray<TDelivery> =>
	A.flat(
		A.map(deliveries, (delivery: TDelivery): ReadonlyArray<TDelivery> => {
			if (!random.chance(SCENARIO.RETRY_RATE)) {
				return [delivery];
			}
			const at = new Date(delivery.at.getTime() + random.int(1, 10) * MINUTE);
			return [delivery, { ...delivery, at, signedAt: at, kind: DELIVERY_KIND.RETRY }];
		}),
	);

const attacks = (deliveries: ReadonlyArray<TDelivery>): ReadonlyArray<TDelivery> => [
	...A.filterMap(FORGED_INDEXES, (index: number): TDelivery | undefined => {
		const target = deliveries[index];
		return target === undefined
			? undefined
			: { ...target, at: new Date(target.at.getTime() + 5 * MINUTE), kind: DELIVERY_KIND.FORGED };
	}),
	...A.filterMap(REPLAYED_INDEXES, (index: number): TDelivery | undefined => {
		const target = deliveries[index];
		return target === undefined
			? undefined
			: {
					...target,
					at: new Date(target.signedAt.getTime() + REPLAY_DELAY),
					kind: DELIVERY_KIND.STALE_REPLAY,
				};
	}),
];

export const buildDeliveries = (plans: ReadonlyArray<TPlannedPayment>): ReadonlyArray<TDelivery> => {
	const random = createRandom(SCENARIO.SEED + DELIVERY_SEED_OFFSET);
	const ordered = A.sortBy(
		withRetries(
			random,
			A.flat(A.map(plans, (plan: TPlannedPayment): ReadonlyArray<TDelivery> => planDeliveries(random, plan))),
		),
		(delivery: TDelivery): number => delivery.at.getTime(),
	);
	return A.sortBy([...ordered, ...attacks(ordered)], (delivery: TDelivery): number => delivery.at.getTime());
};
