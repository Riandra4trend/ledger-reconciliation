import {
	addDays,
	contractFee,
	PROVIDER,
	STATEMENT_FORMAT,
	sumBy,
	type TStatementFormat,
	toWibDate,
	wibHour,
} from "@lr/contracts";
import { runningStatement, type TParsedStatement } from "@lr/reconciliation";
import { A } from "@mobily/ts-belt";
import { DESCRIPTION, ID_PREFIX, SCENARIO } from "./config";
import { COMPANY } from "./people";
import type { TMoneyEvent, TPlannedPayment } from "./plan-types";
import { businessDays, ewalletWindow, qrisBatch } from "./settlements";

type TBankMove = {
	readonly date: string;
	readonly order: number;
	readonly amount: number;
	readonly description: string;
};

const COMPACT = /-/g;
const SPACE = " ";
const MAX_DESCRIPTION = 46;
const ORDER = { QRIS: 8, EWALLET: 9, MISC: 12 } as const;

const qrisMoves = (plans: ReadonlyArray<TPlannedPayment>): ReadonlyArray<TBankMove> =>
	A.filterMap(businessDays(), (day: string): TBankMove | undefined => {
		const batch = qrisBatch(plans, day);
		const net =
			sumBy(batch.lines, (line): number => line.net) -
			(day === SCENARIO.SHORT_QRIS_BUSINESS_DAY ? SCENARIO.SHORT_AMOUNT : 0);
		return day === SCENARIO.LATE_QRIS_BUSINESS_DAY
			? undefined
			: {
					date: batch.payoutDate,
					order: ORDER.QRIS,
					amount: net,
					description: `${DESCRIPTION.QRIS_SETTLEMENT} ${batch.batchId}`,
				};
	});

const ewalletMoves = (plans: ReadonlyArray<TPlannedPayment>): ReadonlyArray<TBankMove> =>
	A.map(businessDays(), (day: string): TBankMove => {
		const payout = addDays(day, 1);
		const compact = payout.replace(COMPACT, "");
		const net = sumBy(ewalletWindow(plans, day), (entry): number =>
			entry.refund
				? -entry.event.amount
				: entry.event.amount - contractFee(PROVIDER.EWALLET, entry.event.amount),
		);
		return {
			date: payout,
			order: ORDER.EWALLET,
			amount: net,
			description: `${DESCRIPTION.EWALLET_SETTLEMENT} ${compact} ${DESCRIPTION.EWALLET_REF} ${ID_PREFIX.EWALLET_BATCH}${compact}`,
		};
	});

const vaDescription = (plan: TPlannedPayment): string =>
	plan.truncatedBankText
		? DESCRIPTION.VA_TRUNCATED
		: `${DESCRIPTION.VA_TRANSFER} ${plan.vaNumber ?? ""} ${plan.payer.toUpperCase()}`.slice(
				0,
				MAX_DESCRIPTION,
			);

const vaMoves = (plans: ReadonlyArray<TPlannedPayment>): ReadonlyArray<TBankMove> =>
	A.flat(
		A.map(
			A.filter(plans, (plan: TPlannedPayment): boolean => plan.provider === PROVIDER.VA),
			(plan: TPlannedPayment): ReadonlyArray<TBankMove> =>
				A.map(plan.captures, (event: TMoneyEvent): TBankMove => {
					const day = toWibDate(event.at);
					return {
						date: wibHour(event.at) >= SCENARIO.VA_SAME_DAY_HOUR ? addDays(day, 1) : day,
						order: wibHour(event.at) + event.at.getUTCMinutes() / 60,
						amount: event.amount - contractFee(PROVIDER.VA, event.amount),
						description: vaDescription(plan),
					};
				}),
		),
	);

const miscMoves = (): ReadonlyArray<TBankMove> => [
	{
		date: SCENARIO.ADMIN_FEE_DAY,
		order: ORDER.MISC,
		amount: -SCENARIO.ADMIN_FEE,
		description: DESCRIPTION.ADMIN_FEE,
	},
	{
		date: SCENARIO.UNIDENTIFIED_DAY,
		order: ORDER.MISC,
		amount: SCENARIO.UNIDENTIFIED_AMOUNT,
		description: `${DESCRIPTION.INCOMING_TRANSFER}${SPACE}${COMPANY.UNKNOWN_PAYER}`,
	},
];

export const bankMoves = (plans: ReadonlyArray<TPlannedPayment>): ReadonlyArray<TBankMove> => {
	const base = [...qrisMoves(plans), ...ewalletMoves(plans), ...vaMoves(plans), ...miscMoves()];
	const duplicated = A.head(
		A.sortBy(
			A.filter(
				base,
				(move: TBankMove): boolean =>
					move.date === SCENARIO.BANK_DUPLICATE_DAY &&
					move.description.startsWith(DESCRIPTION.VA_TRANSFER) &&
					move.description !== DESCRIPTION.VA_TRUNCATED,
			),
			(move: TBankMove): number => move.order,
		),
	);
	const all =
		duplicated === undefined || duplicated === null
			? base
			: [...base, { ...duplicated, order: duplicated.order + 0.01 }];
	return A.sortBy(
		all,
		(move: TBankMove): string =>
			`${move.date}|${String(move.order.toFixed(4)).padStart(9, "0")}|${move.description}`,
	);
};

export const statementFor = (
	moves: ReadonlyArray<TBankMove>,
	from: string,
	to: string,
	opening: number,
	format: TStatementFormat = STATEMENT_FORMAT.CSV,
): TParsedStatement => {
	const inPeriod = A.filter(moves, (move: TBankMove): boolean => move.date >= from && move.date <= to);
	const built = runningStatement(opening, inPeriod, format === STATEMENT_FORMAT.CSV);
	return {
		format,
		bankAccountNo: COMPANY.MERCHANT_ACCOUNT,
		periodStart: from,
		periodEnd: to,
		openingBalance: opening,
		closingBalance: built.balance,
		lines: built.lines,
	};
};
