import {
	ACCOUNT_CODE,
	datesInRange,
	PROVIDER_PROFILE,
	PROVIDERS,
	sumBy,
	type TAccountCode,
	type TCashPosition,
	type TCashPositionDay,
	type TProvider,
} from "@lr/contracts";
import { dailyBalances, type TDailyBalance } from "@lr/ledger";
import { statementImports, statementLines } from "@lr/reconciliation";
import type { TExecutor } from "@lr/shared/db";
import { A, D } from "@mobily/ts-belt";
import { asc, lte } from "drizzle-orm";

const CLEARING: ReadonlyArray<TAccountCode> = A.map(
	PROVIDERS,
	(provider: TProvider): TAccountCode => PROVIDER_PROFILE[provider].clearingAccount,
);

const balanceOn = (series: ReadonlyArray<TDailyBalance> | undefined, date: string): number =>
	A.find(series ?? [], (point: TDailyBalance): boolean => point.date === date)?.balance ?? 0;

type TStatementPoint = {
	readonly date: string;
	readonly balance: number;
};

const statementBalances = async (db: TExecutor, to: string): Promise<ReadonlyArray<TStatementPoint>> => {
	const imports = await db.select().from(statementImports).orderBy(asc(statementImports.periodStart));
	const lines = await db
		.select({
			bookedOn: statementLines.bookedOn,
			amount: statementLines.amount,
			importId: statementLines.importId,
		})
		.from(statementLines)
		.where(lte(statementLines.bookedOn, to))
		.orderBy(asc(statementLines.bookedOn), asc(statementLines.id));
	return A.flat(
		A.map(
			imports,
			(statement): ReadonlyArray<TStatementPoint> =>
				A.map(
					datesInRange(statement.periodStart, statement.periodEnd),
					(date: string): TStatementPoint => ({
						date,
						balance:
							statement.openingBalance +
							sumBy(
								A.filter(lines, (line): boolean => line.importId === statement.id && line.bookedOn <= date),
								(line): number => line.amount,
							),
					}),
				),
		),
	);
};

export const cashPosition = async (
	db: TExecutor,
	from: string,
	to: string,
	knownAt?: Date,
): Promise<TCashPosition> => {
	const series = await dailyBalances(
		db,
		[ACCOUNT_CODE.BANK_OPERATING, ACCOUNT_CODE.CASH_IN_TRANSIT, ...CLEARING],
		from,
		to,
		knownAt,
	);
	const statement = await statementBalances(db, to);
	return {
		from,
		to,
		knownAt: knownAt?.toISOString() ?? null,
		days: A.map(datesInRange(from, to), (date: string): TCashPositionDay => {
			const bankLedger = balanceOn(series[ACCOUNT_CODE.BANK_OPERATING], date);
			const inTransit = balanceOn(series[ACCOUNT_CODE.CASH_IN_TRANSIT], date);
			const clearing = D.fromPairs(
				A.map(PROVIDERS, (provider: TProvider): readonly [string, number] => [
					provider,
					balanceOn(series[PROVIDER_PROFILE[provider].clearingAccount], date),
				]),
			) as Record<TProvider, number>;
			const owed = sumBy(PROVIDERS, (provider: TProvider): number => clearing[provider]);
			const bankStatement = A.find(statement, (point): boolean => point.date === date)?.balance ?? null;
			return {
				date,
				bankLedger,
				bankStatement,
				unreconciled: bankStatement === null ? null : bankStatement - bankLedger,
				inTransit,
				clearing,
				owedByProviders: owed,
				total: bankLedger + inTransit + owed,
			};
		}),
	};
};
