import { EXCEPTION_KIND, EXCEPTION_STATUS, EXCEPTION_SUBJECT, MEMBER_TYPE } from "@lr/contracts";
import type { TExecutor } from "@lr/shared/db";
import { A } from "@mobily/ts-belt";
import { and, asc, eq, ne } from "drizzle-orm";
import { reconExceptions, statementLines, type TStatementLineRow } from "../db/schema";
import type { TEngineLine } from "../engine/types";
import type { TMemberRef } from "./bank-items";

export const toEngineLine = (row: TStatementLineRow): TEngineLine => ({
	id: String(row.id),
	bookedOn: row.bookedOn,
	amount: row.amount,
	description: row.description,
});

export const loadStatementLines = (db: TExecutor): Promise<ReadonlyArray<TStatementLineRow>> =>
	db.select().from(statementLines).orderBy(asc(statementLines.bookedOn), asc(statementLines.id));

const flaggedDuplicates = async (db: TExecutor): Promise<ReadonlySet<string>> => {
	const rows = await db
		.select({ subjectId: reconExceptions.subjectId })
		.from(reconExceptions)
		.where(
			and(
				eq(reconExceptions.kind, EXCEPTION_KIND.DUPLICATE),
				eq(reconExceptions.subjectType, EXCEPTION_SUBJECT.STATEMENT_LINE),
				ne(reconExceptions.status, EXCEPTION_STATUS.RESOLVED),
			),
		);
	return new Set(A.map(rows, (row): string => row.subjectId));
};

export const loadOpenLines = async (
	db: TExecutor,
	members: ReadonlyArray<TMemberRef>,
): Promise<ReadonlyArray<TEngineLine>> => {
	const matched = new Set(
		A.filterMap(members, (member: TMemberRef): string | undefined =>
			member.memberType === MEMBER_TYPE.STATEMENT_LINE ? member.memberId : undefined,
		),
	);
	const duplicates = await flaggedDuplicates(db);
	const rows = await loadStatementLines(db);
	return A.filterMap(rows, (row: TStatementLineRow): TEngineLine | undefined => {
		const id = String(row.id);
		return matched.has(id) || duplicates.has(id) ? undefined : toEngineLine(row);
	});
};
