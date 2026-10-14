import {
	AGEING_BUCKET,
	AGEING_BUCKETS,
	AGEING_GROUP,
	daysBetween,
	EXCEPTION_KIND,
	EXCEPTION_STATUS,
	MATCH_SCOPE,
	MATCH_STATUS,
	MEMBER_TYPE,
	PROVIDERS,
	sumBy,
	type TAgeing,
	type TAgeingBucket,
	type TAgeingCell,
	type TAgeingGroup,
	type TAgeingRow,
	type TExceptionKind,
	type TProvider,
} from "@lr/contracts";
import {
	loadBankUniverse,
	matchGroups,
	matchMembers,
	reconExceptions,
	statementLines,
	type TEngineItem,
} from "@lr/reconciliation";
import type { TExecutor } from "@lr/shared/db";
import { A } from "@mobily/ts-belt";
import { and, eq, ne } from "drizzle-orm";
import { match, P } from "ts-pattern";

type TAged = {
	readonly days: number;
	readonly amount: number;
};

export const bucketOf = (days: number): TAgeingBucket =>
	match(days)
		.with(P.number.lte(1), (): TAgeingBucket => AGEING_BUCKET.DAYS_0_1)
		.with(P.number.lte(3), (): TAgeingBucket => AGEING_BUCKET.DAYS_2_3)
		.with(P.number.lte(7), (): TAgeingBucket => AGEING_BUCKET.DAYS_4_7)
		.otherwise((): TAgeingBucket => AGEING_BUCKET.DAYS_8_PLUS);

const row = (
	group: TAgeingGroup,
	provider: TProvider | null,
	kind: TExceptionKind | null,
	aged: ReadonlyArray<TAged>,
): TAgeingRow => ({
	group,
	provider,
	kind,
	cells: A.map(AGEING_BUCKETS, (bucket: TAgeingBucket): TAgeingCell => {
		const inBucket = A.filter(aged, (entry: TAged): boolean => bucketOf(entry.days) === bucket);
		return {
			bucket,
			count: A.length(inBucket),
			amount: sumBy(inBucket, (entry: TAged): number => entry.amount),
		};
	}),
	count: A.length(aged),
	amount: sumBy(aged, (entry: TAged): number => entry.amount),
});

const matchedLineIds = async (db: TExecutor): Promise<ReadonlySet<string>> => {
	const rows = await db
		.select({ memberId: matchMembers.memberId })
		.from(matchMembers)
		.innerJoin(matchGroups, eq(matchGroups.id, matchMembers.groupId))
		.where(
			and(
				eq(matchMembers.scope, MATCH_SCOPE.BANK),
				eq(matchMembers.active, true),
				eq(matchMembers.memberType, MEMBER_TYPE.STATEMENT_LINE),
				eq(matchGroups.status, MATCH_STATUS.CONFIRMED),
			),
		);
	return new Set(A.map(rows, (entry): string => entry.memberId));
};

const EXCEPTION_KINDS: ReadonlyArray<TExceptionKind> = [
	EXCEPTION_KIND.UNMATCHED,
	EXCEPTION_KIND.AMOUNT_MISMATCH,
	EXCEPTION_KIND.DUPLICATE,
	EXCEPTION_KIND.LATE,
];

export const ageing = async (db: TExecutor, asOf: string): Promise<TAgeing> => {
	const universe = await loadBankUniverse(db);
	const matched = await matchedLineIds(db);
	const lines = A.filter(
		await db.select().from(statementLines),
		(line): boolean => !matched.has(String(line.id)) && line.bookedOn <= asOf,
	);
	const exceptions = await db
		.select()
		.from(reconExceptions)
		.where(ne(reconExceptions.status, EXCEPTION_STATUS.RESOLVED));
	const itemRows = A.map(
		PROVIDERS,
		(provider: TProvider): TAgeingRow =>
			row(
				AGEING_GROUP.LEDGER_ITEMS,
				provider,
				null,
				A.map(
					A.filter(
						universe.openItems,
						(item: TEngineItem): boolean => item.provider === provider && item.expectedOn <= asOf,
					),
					(item: TEngineItem): TAged => ({
						days: daysBetween(item.expectedOn, asOf),
						amount: item.expectedAmount,
					}),
				),
			),
	);
	const lineRow = row(
		AGEING_GROUP.BANK_LINES,
		null,
		null,
		A.map(lines, (line): TAged => ({ days: daysBetween(line.bookedOn, asOf), amount: line.amount })),
	);
	const exceptionRows = A.map(
		EXCEPTION_KINDS,
		(kind: TExceptionKind): TAgeingRow =>
			row(
				AGEING_GROUP.EXCEPTIONS,
				null,
				kind,
				A.map(
					A.filter(exceptions, (exception): boolean => exception.kind === kind),
					(exception): TAged => ({ days: daysBetween(exception.ageBasisOn, asOf), amount: exception.amount }),
				),
			),
	);
	return { asOf, rows: [...itemRows, lineRow, ...exceptionRows] };
};
