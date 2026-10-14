import { datesInRange, PROVIDER, PROVIDERS, type TProvider, wibDayStart } from "@lr/contracts";
import { vaNumberFor } from "@lr/payments";
import { A } from "@mobily/ts-belt";
import { anomalies } from "./anomalies";
import { DAILY_VOLUME, ID_PREFIX, SCENARIO } from "./config";
import { FIRST_NAMES, LAST_NAMES } from "./people";
import type { TPaymentPlan, TPlannedPayment } from "./plan-types";
import { createRandom, type TRandom } from "./random";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const ORDER_DIGITS = 4;
const COMPACT = /-/g;

export const orderRef = (day: string, sequence: number): string =>
	`${ID_PREFIX.ORDER}${day.replace(COMPACT, "")}-${String(sequence).padStart(ORDER_DIGITS, "0")}`;

const TXN_PREFIX: Readonly<Record<TProvider, string>> = {
	[PROVIDER.QRIS]: ID_PREFIX.QRIS_TXN,
	[PROVIDER.VA]: ID_PREFIX.VA_PAYMENT,
	[PROVIDER.EWALLET]: ID_PREFIX.EWALLET_TXN,
};

const createdAtFor = (random: TRandom, day: string, provider: TProvider): Date => {
	const lateEvening = provider === PROVIDER.EWALLET && random.chance(SCENARIO.LATE_EVENING_RATE);
	const minutes = lateEvening ? random.int(23 * 60 + 2, 23 * 60 + 50) : random.int(7 * 60, 22 * 60 + 40);
	return new Date(wibDayStart(day).getTime() + minutes * MINUTE);
};

const regularPayment = (
	random: TRandom,
	day: string,
	provider: TProvider,
	sequence: number,
): TPaymentPlan => {
	const volume = DAILY_VOLUME[provider];
	const createdAt = createdAtFor(random, day, provider);
	const amount = random.amount(volume.amountMin, volume.amountMax, volume.step);
	const expires = provider === PROVIDER.VA ? DAY : 30 * MINUTE;
	const expired = random.chance(SCENARIO.EXPIRY_RATE);
	const delay = provider === PROVIDER.VA ? random.int(5, 150) * MINUTE : random.int(1, 8) * MINUTE;
	const paidAt = new Date(Math.min(createdAt.getTime() + delay, wibDayStart(day).getTime() + DAY - MINUTE));
	return {
		orderRef: orderRef(day, sequence),
		provider,
		amount,
		allowPartial: false,
		payer: `${random.pick(FIRST_NAMES)} ${random.pick(LAST_NAMES)}`,
		createdAt,
		expiresAt: new Date(createdAt.getTime() + expires),
		captures: expired
			? []
			: [{ txnId: `${TXN_PREFIX[provider]}${orderRef(day, sequence).slice(4)}`, amount, at: paidAt }],
		refunds: [],
		expiredAt: expired && provider !== PROVIDER.VA ? new Date(createdAt.getTime() + expires) : null,
		webhookMissing: false,
		orphan: false,
		refundFirst: false,
		truncatedBankText: provider === PROVIDER.VA && random.chance(SCENARIO.VA_TRUNCATED_RATE),
	};
};

const dayPlans = (random: TRandom, day: string): ReadonlyArray<TPaymentPlan> => {
	const counts = A.map(PROVIDERS, (provider: TProvider): number =>
		random.int(DAILY_VOLUME[provider].min, DAILY_VOLUME[provider].max),
	);
	const providers = A.flat(
		A.mapWithIndex(
			PROVIDERS,
			(index: number, provider: TProvider): ReadonlyArray<TProvider> =>
				A.repeat(counts[index] ?? 0, provider),
		),
	);
	return A.mapWithIndex(
		providers,
		(index: number, provider: TProvider): TPaymentPlan => regularPayment(random, day, provider, index + 1),
	);
};

type TIntentAssignment = {
	readonly next: number;
	readonly plans: ReadonlyArray<TPlannedPayment>;
};

const assignIntents = (plans: ReadonlyArray<TPaymentPlan>): ReadonlyArray<TPlannedPayment> => {
	const ordered = A.sort(
		plans,
		(left: TPaymentPlan, right: TPaymentPlan): number =>
			left.createdAt.getTime() - right.createdAt.getTime() || left.orderRef.localeCompare(right.orderRef),
	);
	const start: TIntentAssignment = { next: 1, plans: [] };
	return A.reduce(ordered, start, (state: TIntentAssignment, plan: TPaymentPlan): TIntentAssignment => {
		const intentId = plan.orphan ? null : state.next;
		return {
			next: plan.orphan ? state.next : state.next + 1,
			plans: A.append(state.plans, {
				...plan,
				intentId,
				vaNumber: plan.provider === PROVIDER.VA && intentId !== null ? vaNumberFor(intentId) : null,
			}),
		};
	}).plans;
};

export const buildPlan = (): ReadonlyArray<TPlannedPayment> => {
	const random = createRandom(SCENARIO.SEED);
	const regular = A.flat(
		A.map(
			datesInRange(SCENARIO.FIRST_DAY, SCENARIO.LAST_DAY),
			(day: string): ReadonlyArray<TPaymentPlan> => dayPlans(random, day),
		),
	);
	return assignIntents(anomalies(random, regular));
};
