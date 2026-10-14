import {
	EXCEPTION_KIND,
	EXCEPTION_STATUS,
	EXCEPTION_SUBJECT,
	MATCH_SCOPE,
	MATCH_STATUS,
	MEMBER_TYPE,
	RESOLUTION_ACTION,
} from "@lr/contracts";
import type { TExecutor } from "@lr/shared/db";
import { A } from "@mobily/ts-belt";
import { and, eq, inArray, ne } from "drizzle-orm";
import { matchGroups, matchMembers, reconExceptions, type TExceptionRow } from "../db/schema";
import { SYSTEM_ACTOR, type TReconDeps } from "../deps";
import { memberKey, memberOfItemId } from "../items/bank-items";

export type TMemberRow = {
	readonly groupId: number;
	readonly memberType: string;
	readonly memberId: string;
};

type TClearedException = {
	readonly id: number;
	readonly journalId: number;
};

type TConfirmedGroup = {
	readonly id: number;
	readonly journalId: number | null;
};

export const bankMembers = (db: TExecutor): Promise<ReadonlyArray<TMemberRow>> =>
	db
		.select({
			groupId: matchMembers.groupId,
			memberType: matchMembers.memberType,
			memberId: matchMembers.memberId,
		})
		.from(matchMembers)
		.where(and(eq(matchMembers.scope, MATCH_SCOPE.BANK), eq(matchMembers.active, true)));

const subjectKey = (subjectType: string, subjectId: string): string =>
	subjectType === EXCEPTION_SUBJECT.STATEMENT_LINE
		? `${MEMBER_TYPE.STATEMENT_LINE}|${subjectId}`
		: memberKey(memberOfItemId(subjectId));

const journalsByMember = (
	confirmed: ReadonlyArray<TConfirmedGroup>,
	members: ReadonlyArray<TMemberRow>,
): Map<string, number> =>
	new Map(
		A.filterMap(members, (member: TMemberRow): readonly [string, number] | undefined => {
			const journalId = A.find(
				confirmed,
				(group: TConfirmedGroup): boolean => group.id === member.groupId,
			)?.journalId;
			return journalId === undefined || journalId === null
				? undefined
				: [`${member.memberType}|${member.memberId}`, journalId];
		}),
	);

export const clearMatched = async (deps: TReconDeps, members: ReadonlyArray<TMemberRow>): Promise<number> => {
	const confirmed = await deps.db
		.select({ id: matchGroups.id, journalId: matchGroups.journalId })
		.from(matchGroups)
		.where(and(eq(matchGroups.scope, MATCH_SCOPE.BANK), eq(matchGroups.status, MATCH_STATUS.CONFIRMED)));
	const journalByKey = journalsByMember(confirmed, members);
	const open = await deps.db
		.select()
		.from(reconExceptions)
		.where(
			and(
				ne(reconExceptions.status, EXCEPTION_STATUS.RESOLVED),
				inArray(reconExceptions.kind, [EXCEPTION_KIND.UNMATCHED, EXCEPTION_KIND.LATE]),
			),
		);
	const cleared = A.filterMap(open, (row: TExceptionRow): TClearedException | undefined => {
		const journalId = journalByKey.get(subjectKey(row.subjectType, row.subjectId));
		return journalId === undefined ? undefined : { id: row.id, journalId };
	});
	const now = deps.clock.now();
	await A.reduce(
		cleared,
		Promise.resolve(),
		async (previous: Promise<void>, entry: TClearedException): Promise<void> => {
			await previous;
			await deps.db
				.update(reconExceptions)
				.set({
					status: EXCEPTION_STATUS.RESOLVED,
					resolutionAction: RESOLUTION_ACTION.MATCHED,
					resolutionJournalId: entry.journalId,
					resolvedAt: now,
					resolvedBy: SYSTEM_ACTOR,
				})
				.where(eq(reconExceptions.id, entry.id));
		},
	);
	return A.length(cleared);
};
