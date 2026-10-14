import { ERROR_CODE, MATCH_STATUS, MEMBER_TYPE, sumBy } from "@lr/contracts";
import { postJournal } from "@lr/ledger";
import { appError, type TClock } from "@lr/shared";
import type { TTx } from "@lr/shared/db";
import { A } from "@mobily/ts-belt";
import { eq, inArray } from "drizzle-orm";
import { matchGroups, statementLines, type TMatchGroupRow, type TStatementLineRow } from "../db/schema";
import { itemsForMembers, type TBankUniverse } from "../items/bank-items";
import { matchJournal } from "./match-journal";
import { groupMembers, type TMemberInput } from "./persist";

const isLine = (member: TMemberInput): boolean => member.memberType === MEMBER_TYPE.STATEMENT_LINE;

export const loadGroup = async (tx: TTx, groupId: number): Promise<TMatchGroupRow> => {
	const [group] = await tx.select().from(matchGroups).where(eq(matchGroups.id, groupId));
	if (group === undefined) {
		throw appError(ERROR_CODE.NOT_FOUND, { groupId });
	}
	return group;
};

export const confirmGroupWithin = async (
	tx: TTx,
	universe: TBankUniverse,
	group: TMatchGroupRow,
	clock: TClock,
	actor: string,
): Promise<number> => {
	const members = await groupMembers(tx, group.id);
	const lineIds = A.map(A.filter(members, isLine), (member: TMemberInput): string => member.memberId);
	const lines: ReadonlyArray<TStatementLineRow> = await tx
		.select()
		.from(statementLines)
		.where(inArray(statementLines.id, [...A.map(lineIds, Number)]));
	const items = itemsForMembers(universe, A.reject(members, isLine));
	const latest = A.last(A.sortBy(lines, (line: TStatementLineRow): string => line.bookedOn)) ?? null;
	if (latest === null || A.isEmpty(items)) {
		throw appError(ERROR_CODE.MATCH_INVALID, { groupId: group.id });
	}
	const posted = await postJournal(
		tx,
		matchJournal({
			groupId: group.id,
			lineAmount: sumBy(lines, (line: TStatementLineRow): number => line.amount),
			bookedOn: latest.bookedOn,
			lineIds,
			items,
		}),
		clock,
	);
	await tx
		.update(matchGroups)
		.set({
			status: MATCH_STATUS.CONFIRMED,
			journalId: posted.journal.id,
			decidedAt: clock.now(),
			decidedBy: actor,
		})
		.where(eq(matchGroups.id, group.id));
	return posted.journal.id;
};
