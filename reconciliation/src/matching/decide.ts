import {
	ERROR_CODE,
	MATCH_SCOPE,
	MATCH_STATUS,
	MATCH_TIER,
	REASON_CODE,
	sumBy,
	type TManualMatchBody,
} from "@lr/contracts";
import { appError } from "@lr/shared";
import type { TTx } from "@lr/shared/db";
import { A } from "@mobily/ts-belt";
import { eq } from "drizzle-orm";
import { matchGroups, matchMembers, type TMatchGroupRow } from "../db/schema";
import type { TReconDeps } from "../deps";
import { ENGINE } from "../engine/config";
import { matchSignature } from "../engine/proposal";
import type { TEngineItem, TEngineLine } from "../engine/types";
import { detectExceptions } from "../exceptions/detect";
import { loadBankUniverse } from "../items/bank-items";
import { loadOpenLines } from "../items/lines";
import { RECON_LOG_EVENT } from "../log-events";
import { confirmGroupWithin, loadGroup } from "./confirm";
import { insertGroup, itemMember, lineMember, type TMemberInput } from "./persist";

export type TDecision = {
	readonly groupId: number;
	readonly journalId: number | null;
};

const requireSuggested = async (tx: TTx, groupId: number): Promise<TMatchGroupRow> => {
	const group = await loadGroup(tx, groupId);
	if (group.status !== MATCH_STATUS.SUGGESTED) {
		throw appError(ERROR_CODE.MATCH_NOT_SUGGESTED, { groupId, status: group.status });
	}
	return group;
};

export const confirmMatch = async (deps: TReconDeps, groupId: number, actor: string): Promise<TDecision> => {
	const journalId = await deps.db.transaction(async (tx: TTx): Promise<number> => {
		const group = await requireSuggested(tx, groupId);
		return confirmGroupWithin(tx, await loadBankUniverse(tx), group, deps.clock, actor);
	});
	await detectExceptions(deps, []);
	deps.logger.info(RECON_LOG_EVENT.MATCH_CONFIRMED, { group_id: groupId, journal_id: journalId, actor });
	return { groupId, journalId };
};

export const rejectMatch = async (deps: TReconDeps, groupId: number, actor: string): Promise<TDecision> => {
	await deps.db.transaction(async (tx: TTx): Promise<void> => {
		await requireSuggested(tx, groupId);
		await tx
			.update(matchGroups)
			.set({ status: MATCH_STATUS.REJECTED, decidedAt: deps.clock.now(), decidedBy: actor })
			.where(eq(matchGroups.id, groupId));
		await tx.update(matchMembers).set({ active: false }).where(eq(matchMembers.groupId, groupId));
	});
	await detectExceptions(deps, []);
	deps.logger.info(RECON_LOG_EVENT.MATCH_REJECTED, { group_id: groupId, actor });
	return { groupId, journalId: null };
};

export const manualMatch = async (
	deps: TReconDeps,
	input: TManualMatchBody,
	actor: string,
): Promise<TDecision> => {
	const decision = await deps.db.transaction(async (tx: TTx): Promise<TDecision> => {
		const universe = await loadBankUniverse(tx);
		const lines = A.filter(await loadOpenLines(tx, universe.activeMembers), (line: TEngineLine): boolean =>
			A.includes(input.lineIds, line.id),
		);
		const items = A.filter(universe.openItems, (item: TEngineItem): boolean =>
			A.includes(input.itemIds, item.id),
		);
		if (
			A.length(lines) !== A.length(A.uniq(input.lineIds)) ||
			A.length(items) !== A.length(A.uniq(input.itemIds))
		) {
			throw appError(ERROR_CODE.MATCH_CONFLICT, { lineIds: input.lineIds, itemIds: input.itemIds });
		}
		const group = await insertGroup(tx, {
			scope: MATCH_SCOPE.BANK,
			tier: MATCH_TIER.MANUAL,
			confidence: ENGINE.CONFIDENCE_EXACT,
			status: MATCH_STATUS.SUGGESTED,
			signature: matchSignature(input.lineIds, input.itemIds),
			reasons: [{ code: REASON_CODE.MANUAL, params: { actor } }],
			alternatives: [],
			statementAmount: sumBy(lines, (line: TEngineLine): number => line.amount),
			itemsAmount: sumBy(items, (item: TEngineItem): number => item.expectedAmount),
			members: [
				...A.map(lines, (line: TEngineLine): TMemberInput => lineMember(line.id, line.amount)),
				...A.map(items, itemMember),
			],
			now: deps.clock.now(),
			actor,
		});
		return { groupId: group.id, journalId: await confirmGroupWithin(tx, universe, group, deps.clock, actor) };
	});
	await detectExceptions(deps, []);
	deps.logger.info(RECON_LOG_EVENT.MATCH_CONFIRMED, {
		group_id: decision.groupId,
		journal_id: decision.journalId,
		actor,
	});
	return decision;
};
