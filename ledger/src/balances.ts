import { datesInRange, type TAccountCode, toRupiah, wibDayStart, wibNextDayStart } from "@lr/contracts";
import type { TExecutor } from "@lr/shared/db";
import { A, D } from "@mobily/ts-belt";
import { and, gte, inArray, lt, lte, type SQL, sql } from "drizzle-orm";
import { ledgerJournals, ledgerPostings } from "./db/schema";
import type { TBalanceQuery } from "./types";

export type TBalances = Readonly<Partial<Record<TAccountCode, number>>>;

export type TDailyBalance = {
	readonly date: string;
	readonly balance: number;
};

export type TDailySeries = Readonly<Partial<Record<TAccountCode, ReadonlyArray<TDailyBalance>>>>;

type TTotalRow = {
	readonly accountCode: TAccountCode;
	readonly total: string;
};

type TDailyRow = TTotalRow & {
	readonly day: string;
};

const WIB_DAY = sql<string>`to_char(${ledgerJournals.effectiveAt} + interval '7 hours', 'YYYY-MM-DD')`;

const knownFilter = (knownAt: Date | undefined): SQL | undefined =>
	knownAt === undefined ? undefined : lte(ledgerJournals.recordedAt, knownAt);

const totalsWhere = async (db: TExecutor, where: SQL | undefined): Promise<TBalances> => {
	const rows: ReadonlyArray<TTotalRow> = await db
		.select({
			accountCode: ledgerPostings.accountCode,
			total: sql<string>`coalesce(sum(${ledgerPostings.amount}), 0)::text`,
		})
		.from(ledgerPostings)
		.innerJoin(ledgerJournals, sql`${ledgerJournals.id} = ${ledgerPostings.journalId}`)
		.where(where)
		.groupBy(ledgerPostings.accountCode);
	return D.fromPairs(
		A.map(rows, (row: TTotalRow): readonly [string, number] => [row.accountCode, toRupiah(row.total)]),
	);
};

export const balancesAt = (db: TExecutor, query: TBalanceQuery): Promise<TBalances> =>
	totalsWhere(db, and(lte(ledgerJournals.effectiveAt, query.asOf), knownFilter(query.knownAt)));

export const balanceAt = async (
	db: TExecutor,
	accountCode: TAccountCode,
	query: TBalanceQuery,
): Promise<number> => {
	const totals = await totalsWhere(
		db,
		and(
			inArray(ledgerPostings.accountCode, [accountCode]),
			lte(ledgerJournals.effectiveAt, query.asOf),
			knownFilter(query.knownAt),
		),
	);
	return totals[accountCode] ?? 0;
};

const accumulate = (
	days: ReadonlyArray<string>,
	opening: number,
	movement: (day: string) => number,
): ReadonlyArray<TDailyBalance> =>
	A.reduce(
		days,
		[] as ReadonlyArray<TDailyBalance>,
		(series: ReadonlyArray<TDailyBalance>, day: string): ReadonlyArray<TDailyBalance> =>
			A.append(series, { date: day, balance: (A.last(series)?.balance ?? opening) + movement(day) }),
	);

export const dailyBalances = async (
	db: TExecutor,
	accountCodes: ReadonlyArray<TAccountCode>,
	fromDate: string,
	toDate: string,
	knownAt?: Date,
): Promise<TDailySeries> => {
	const accounts = inArray(ledgerPostings.accountCode, [...accountCodes]);
	const opening = await totalsWhere(
		db,
		and(accounts, lt(ledgerJournals.effectiveAt, wibDayStart(fromDate)), knownFilter(knownAt)),
	);
	const rows: ReadonlyArray<TDailyRow> = await db
		.select({
			accountCode: ledgerPostings.accountCode,
			day: WIB_DAY,
			total: sql<string>`sum(${ledgerPostings.amount})::text`,
		})
		.from(ledgerPostings)
		.innerJoin(ledgerJournals, sql`${ledgerJournals.id} = ${ledgerPostings.journalId}`)
		.where(
			and(
				accounts,
				gte(ledgerJournals.effectiveAt, wibDayStart(fromDate)),
				lt(ledgerJournals.effectiveAt, wibNextDayStart(toDate)),
				knownFilter(knownAt),
			),
		)
		.groupBy(ledgerPostings.accountCode, WIB_DAY);
	const days = datesInRange(fromDate, toDate);
	return D.fromPairs(
		A.map(accountCodes, (code: TAccountCode): readonly [string, ReadonlyArray<TDailyBalance>] => [
			code,
			accumulate(days, opening[code] ?? 0, (day: string): number =>
				toRupiah(
					A.find(rows, (row: TDailyRow): boolean => row.accountCode === code && row.day === day)?.total ?? 0,
				),
			),
		]),
	);
};
