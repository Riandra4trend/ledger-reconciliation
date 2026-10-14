import {
	ERROR_CODE,
	MATCH_STATUS,
	MEMBER_TYPE,
	type TMatchScope,
	type TMatchStatus,
	type TMatchTier,
} from "@lr/contracts";
import { appError } from "@lr/shared";
import { isPgError, PG_ERROR, type TTx } from "@lr/shared/db";
import { A } from "@mobily/ts-belt";
import { eq } from "drizzle-orm";
import { matchGroups, matchMembers, type TMatchGroupRow, type TMatchMemberInsert } from "../db/schema";
import type { TEngineItem, TReason } from "../engine/types";
import { memberOfItem, type TMemberRef } from "../items/bank-items";

export type TMemberInput = TMemberRef & {
	readonly amount: number;
};

export type TGroupInput = {
	readonly scope: TMatchScope;
	readonly tier: TMatchTier;
	readonly confidence: number;
	readonly status: TMatchStatus;
	readonly signature: string;
	readonly reasons: ReadonlyArray<TReason>;
	readonly alternatives: ReadonlyArray<ReadonlyArray<string>>;
	readonly statementAmount: number;
	readonly itemsAmount: number;
	readonly members: ReadonlyArray<TMemberInput>;
	readonly now: Date;
	readonly actor: string | null;
};

export const lineMember = (lineId: string, amount: number): TMemberInput => ({
	memberType: MEMBER_TYPE.STATEMENT_LINE,
	memberId: lineId,
	amount,
});

export const itemMember = (item: TEngineItem): TMemberInput => ({
	...memberOfItem(item),
	amount: item.expectedAmount,
});

export const insertGroup = async (tx: TTx, input: TGroupInput): Promise<TMatchGroupRow> => {
	const decided = input.status === MATCH_STATUS.CONFIRMED;
	try {
		return await tx.transaction(async (savepoint: TTx): Promise<TMatchGroupRow> => {
			const [group] = await savepoint
				.insert(matchGroups)
				.values({
					scope: input.scope,
					tier: input.tier,
					confidence: input.confidence,
					status: input.status,
					signature: input.signature,
					reasons: A.map(input.reasons, (reason: TReason): TReason => ({ ...reason })),
					alternatives: input.alternatives,
					statementAmount: input.statementAmount,
					itemsAmount: input.itemsAmount,
					difference: input.statementAmount - input.itemsAmount,
					createdAt: input.now,
					decidedAt: decided ? input.now : null,
					decidedBy: decided ? input.actor : null,
				})
				.returning();
			if (group === undefined) {
				throw appError(ERROR_CODE.INTERNAL);
			}
			await savepoint.insert(matchMembers).values([
				...A.map(
					input.members,
					(member: TMemberInput): TMatchMemberInsert => ({
						groupId: group.id,
						scope: input.scope,
						memberType: member.memberType,
						memberId: member.memberId,
						amount: member.amount,
						active: true,
					}),
				),
			]);
			return group;
		});
	} catch (error) {
		throw isPgError(error, PG_ERROR.UNIQUE_VIOLATION)
			? appError(ERROR_CODE.MATCH_CONFLICT, { scope: input.scope }, error)
			: error;
	}
};

export const setGroupJournal = async (tx: TTx, groupId: number, journalId: number): Promise<void> => {
	await tx.update(matchGroups).set({ journalId }).where(eq(matchGroups.id, groupId));
};

export const groupMembers = (tx: TTx, groupId: number): Promise<ReadonlyArray<TMemberInput>> =>
	tx
		.select({
			memberType: matchMembers.memberType,
			memberId: matchMembers.memberId,
			amount: matchMembers.amount,
		})
		.from(matchMembers)
		.where(eq(matchMembers.groupId, groupId));
