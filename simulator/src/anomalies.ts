import { PROVIDER, type TProvider, toWibDate, wibDayStart } from "@lr/contracts";
import { A } from "@mobily/ts-belt";
import { ID_PREFIX } from "./config";
import { FIRST_NAMES, LAST_NAMES } from "./people";
import type { TMoneyEvent, TPaymentPlan } from "./plan-types";
import type { TRandom } from "./random";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const REFUND_SHARE = 0.3;
const REFUND_STEP = 500;
const MIN_REFUNDABLE = 100_000;

type TTweak = (plan: TPaymentPlan) => TPaymentPlan;

const at = (day: string, hour: number, minute: number): Date =>
	new Date(wibDayStart(day).getTime() + hour * HOUR + minute * MINUTE);

const money = (txnId: string, amount: number, instant: Date): TMoneyEvent => ({ txnId, amount, at: instant });

const special = (
	orderRef: string,
	provider: TProvider,
	amount: number,
	createdAt: Date,
	captures: ReadonlyArray<TMoneyEvent>,
	overrides: Partial<TPaymentPlan>,
): TPaymentPlan => ({
	orderRef,
	provider,
	amount,
	allowPartial: false,
	payer: `${FIRST_NAMES[0]} ${LAST_NAMES[0]}`,
	createdAt,
	expiresAt: new Date(createdAt.getTime() + 24 * HOUR),
	captures,
	refunds: [],
	expiredAt: null,
	webhookMissing: false,
	orphan: false,
	refundFirst: false,
	truncatedBankText: false,
	...overrides,
});

const tweakFirst = (
	plans: ReadonlyArray<TPaymentPlan>,
	day: string,
	provider: TProvider,
	tweak: TTweak,
): ReadonlyArray<TPaymentPlan> => {
	const index =
		A.getIndexBy(
			plans,
			(plan: TPaymentPlan): boolean =>
				plan.provider === provider &&
				toWibDate(plan.createdAt) === day &&
				A.length(plan.captures) === 1 &&
				plan.amount >= MIN_REFUNDABLE &&
				plan.expiredAt === null &&
				A.isEmpty(plan.refunds) &&
				!plan.webhookMissing &&
				(plan.captures[0]?.at.getTime() ?? 0) < wibDayStart(day).getTime() + 18 * HOUR,
		) ?? -1;
	return index < 0 ? plans : A.updateAt(plans, index, tweak);
};

const partialRefund = (plan: TPaymentPlan): TPaymentPlan => {
	const capture = plan.captures[0] as TMoneyEvent;
	const amount = Math.round((plan.amount * REFUND_SHARE) / REFUND_STEP) * REFUND_STEP;
	return {
		...plan,
		refunds: [
			money(
				`${ID_PREFIX.QRIS_REFUND}${plan.orderRef.slice(4)}`,
				amount,
				new Date(capture.at.getTime() + 3 * HOUR),
			),
		],
	};
};

const fullRefundFirst = (plan: TPaymentPlan): TPaymentPlan => {
	const capture = plan.captures[0] as TMoneyEvent;
	return {
		...plan,
		refundFirst: true,
		refunds: [
			money(
				`${ID_PREFIX.EWALLET_REFUND}${plan.orderRef.slice(4)}`,
				plan.amount,
				new Date(capture.at.getTime() + 40 * MINUTE),
			),
		],
	};
};

const expiredAfterPaid = (plan: TPaymentPlan): TPaymentPlan => ({
	...plan,
	expiredAt: new Date((plan.captures[0]?.at.getTime() ?? 0) + 20 * MINUTE),
});

export const anomalies = (
	random: TRandom,
	plans: ReadonlyArray<TPaymentPlan>,
): ReadonlyArray<TPaymentPlan> => {
	const extra = [
		special(
			"INV-20261003-0090",
			PROVIDER.VA,
			4_500_000,
			at("2026-10-03", 9, 30),
			[
				money("VA-PAY-20261003-0090A", 2_000_000, at("2026-10-03", 10, 5)),
				money("VA-PAY-20261003-0090B", 2_500_000, at("2026-10-03", 15, 40)),
			],
			{ allowPartial: true, payer: `${random.pick(FIRST_NAMES)} ${random.pick(LAST_NAMES)}` },
		),
		special(
			"INV-20261007-0090",
			PROVIDER.VA,
			1_850_000,
			at("2026-10-07", 10, 50),
			[
				money("VA-PAY-20261007-0090A", 1_850_000, at("2026-10-07", 11, 12)),
				money("VA-PAY-20261007-0090B", 1_850_000, at("2026-10-07", 11, 52)),
			],
			{ payer: `${random.pick(FIRST_NAMES)} ${random.pick(LAST_NAMES)}` },
		),
		special(
			"INV-20260915-0417",
			PROVIDER.QRIS,
			135_000,
			at("2026-10-03", 14, 15),
			[money("QRS-TX-20260915-0417", 135_000, at("2026-10-03", 14, 21))],
			{ orphan: true },
		),
	];
	const steps: ReadonlyArray<readonly [string, TProvider, TTweak]> = [
		["2026-10-02", PROVIDER.QRIS, expiredAfterPaid],
		["2026-10-08", PROVIDER.QRIS, expiredAfterPaid],
		["2026-10-04", PROVIDER.QRIS, partialRefund],
		["2026-10-09", PROVIDER.QRIS, partialRefund],
		["2026-10-05", PROVIDER.EWALLET, fullRefundFirst],
		["2026-10-06", PROVIDER.QRIS, (plan: TPaymentPlan): TPaymentPlan => ({ ...plan, webhookMissing: true })],
	];
	return A.reduce(
		steps,
		[...plans, ...extra] as ReadonlyArray<TPaymentPlan>,
		(current, [day, provider, tweak]): ReadonlyArray<TPaymentPlan> =>
			tweakFirst(current, day, provider, tweak),
	);
};
