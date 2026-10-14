import {
	addDays,
	contractFee,
	datesInRange,
	PROVIDER,
	type TProvider,
	toWibDate,
	wibDayStart,
} from "@lr/contracts";
import type { TParsedSettlement, TParsedSettlementBatch, TParsedSettlementLine } from "@lr/reconciliation";
import { A } from "@mobily/ts-belt";
import { match } from "ts-pattern";
import { ID_PREFIX, SCENARIO } from "./config";
import type { TMoneyEvent, TPlannedPayment } from "./plan-types";

const HOUR = 3_600_000;
const BASIS = 10_000;
const SURCHARGED_LINES = 2;
const COMPACT = /-/g;
const QRIS_BATCH_SUFFIX = "-01";

type TSettledEvent = {
	readonly plan: TPlannedPayment;
	readonly event: TMoneyEvent;
	readonly refund: boolean;
};

const events = (plans: ReadonlyArray<TPlannedPayment>, provider: TProvider): ReadonlyArray<TSettledEvent> =>
	A.sortBy(
		A.flat(
			A.map(
				A.filter(plans, (plan: TPlannedPayment): boolean => plan.provider === provider),
				(plan: TPlannedPayment): ReadonlyArray<TSettledEvent> => [
					...A.map(plan.captures, (event: TMoneyEvent): TSettledEvent => ({ plan, event, refund: false })),
					...A.map(plan.refunds, (event: TMoneyEvent): TSettledEvent => ({ plan, event, refund: true })),
				],
			),
		),
		(entry: TSettledEvent): number => entry.event.at.getTime(),
	);

const line = (entry: TSettledEvent, index: number, surcharge: boolean): TParsedSettlementLine => {
	const gross = entry.refund ? -entry.event.amount : entry.event.amount;
	const fee = match({ refund: entry.refund, surcharge })
		.with({ refund: true }, (): number => 0)
		.with({ surcharge: true }, (): number => Math.round((gross * SCENARIO.SURCHARGE_BASIS_POINTS) / BASIS))
		.otherwise((): number => contractFee(entry.plan.provider, gross));
	return {
		lineNo: index + 1,
		providerTxnId: entry.event.txnId,
		orderRef: entry.plan.orderRef,
		transactedAt: entry.event.at,
		gross,
		fee,
		net: gross - fee,
	};
};

export const qrisBatch = (plans: ReadonlyArray<TPlannedPayment>, day: string): TParsedSettlementBatch => {
	const inDay = A.filter(
		events(plans, PROVIDER.QRIS),
		(entry: TSettledEvent): boolean => toWibDate(entry.event.at) === day,
	);
	const surchargeDay = day === SCENARIO.SURCHARGE_QRIS_BUSINESS_DAY;
	return {
		batchId: `${ID_PREFIX.QRIS_BATCH}${day.replace(COMPACT, "")}${QRIS_BATCH_SUFFIX}`,
		payoutDate: addDays(day, 1),
		lines: A.mapWithIndex(
			inDay,
			(index: number, entry: TSettledEvent): TParsedSettlementLine =>
				line(entry, index, surchargeDay && !entry.refund && index < SURCHARGED_LINES),
		),
	};
};

export const ewalletWindow = (
	plans: ReadonlyArray<TPlannedPayment>,
	day: string,
): ReadonlyArray<TSettledEvent> => {
	const from = wibDayStart(day).getTime() - (24 - SCENARIO.EWALLET_PROVIDER_CUTOFF_HOUR) * HOUR;
	const to = from + 24 * HOUR;
	return A.filter(
		events(plans, PROVIDER.EWALLET),
		(entry: TSettledEvent): boolean => entry.event.at.getTime() >= from && entry.event.at.getTime() < to,
	);
};

export const ewalletBatch = (plans: ReadonlyArray<TPlannedPayment>, day: string): TParsedSettlementBatch => {
	const payout = addDays(day, 1);
	return {
		batchId: `${ID_PREFIX.EWALLET_BATCH}${payout.replace(COMPACT, "")}`,
		payoutDate: payout,
		lines: A.mapWithIndex(
			ewalletWindow(plans, day),
			(index: number, entry: TSettledEvent): TParsedSettlementLine => line(entry, index, false),
		),
	};
};

export const businessDays = (): ReadonlyArray<string> => datesInRange(SCENARIO.FIRST_DAY, SCENARIO.LAST_DAY);

export type TSettlementFile = {
	readonly provider: TProvider;
	readonly payoutDate: string;
	readonly fileName: string;
	readonly settlement: TParsedSettlement;
};

const FILE_NAME = {
	[PROVIDER.QRIS]: "qris-demo-settlement-",
	[PROVIDER.EWALLET]: "dompet-demo-settlement-",
} as const;
const CSV = ".csv";

export const settlementFiles = (plans: ReadonlyArray<TPlannedPayment>): ReadonlyArray<TSettlementFile> => [
	...A.map(businessDays(), (day: string): TSettlementFile => {
		const batch = qrisBatch(plans, day);
		return {
			provider: PROVIDER.QRIS,
			payoutDate: batch.payoutDate,
			fileName: `${FILE_NAME[PROVIDER.QRIS]}${batch.payoutDate}${CSV}`,
			settlement: { provider: PROVIDER.QRIS, batches: [batch] },
		};
	}),
	...A.filterMap(businessDays(), (day: string): TSettlementFile | undefined => {
		const batch = ewalletBatch(plans, day);
		return batch.payoutDate > SCENARIO.EWALLET_REPORT_LAST_PAYOUT
			? undefined
			: {
					provider: PROVIDER.EWALLET,
					payoutDate: batch.payoutDate,
					fileName: `${FILE_NAME[PROVIDER.EWALLET]}${batch.payoutDate}${CSV}`,
					settlement: { provider: PROVIDER.EWALLET, batches: [batch] },
				};
	}),
];
