import { MATCH_SCOPE, MATCH_STATUS, MEMBER_TYPE } from "@lr/contracts";
import type { TTx } from "@lr/shared/db";
import { A } from "@mobily/ts-belt";
import { and, eq } from "drizzle-orm";
import { matchGroups } from "../db/schema";
import { SYSTEM_ACTOR, type TReconDeps } from "../deps";
import { runEngine } from "../engine/engine";
import { matchSignature } from "../engine/proposal";
import type { TEngineItem, TEngineLine, TProposal } from "../engine/types";
import { detectExceptions, type TDetectSummary } from "../exceptions/detect";
import { itemsForMembers, loadBankUniverse, type TBankUniverse } from "../items/bank-items";
import { loadOpenLines } from "../items/lines";
import { RECON_LOG_EVENT } from "../log-events";
import { confirmGroupWithin } from "./confirm";
import { insertGroup, itemMember, lineMember, type TMemberInput } from "./persist";

export type TMatchRunSummary = {
	readonly proposals: number;
	readonly confirmed: number;
	readonly suggested: number;
	readonly duplicates: number;
	readonly unmatched: number;
	readonly exceptions: TDetectSummary;
};

const rejectedSignatures = async (deps: TReconDeps): Promise<ReadonlyArray<string>> =>
	A.map(
		await deps.db
			.select({ signature: matchGroups.signature })
			.from(matchGroups)
			.where(and(eq(matchGroups.scope, MATCH_SCOPE.BANK), eq(matchGroups.status, MATCH_STATUS.REJECTED))),
		(row): string => row.signature,
	);

const consumedReferences = (universe: TBankUniverse): ReadonlyArray<string> =>
	A.flat(
		A.map(
			itemsForMembers(
				universe,
				A.reject(
					universe.activeMembers,
					(member): boolean => member.memberType === MEMBER_TYPE.STATEMENT_LINE,
				),
			),
			(item: TEngineItem): ReadonlyArray<string> => item.references,
		),
	);

const persistProposal = async (
	tx: TTx,
	deps: TReconDeps,
	universe: TBankUniverse,
	lines: ReadonlyArray<TEngineLine>,
	proposal: TProposal,
): Promise<void> => {
	const now = deps.clock.now();
	const group = await insertGroup(tx, {
		scope: MATCH_SCOPE.BANK,
		tier: proposal.tier,
		confidence: proposal.confidence,
		status: MATCH_STATUS.SUGGESTED,
		signature: matchSignature(proposal.lineIds, proposal.itemIds),
		reasons: proposal.reasons,
		alternatives: proposal.alternatives,
		statementAmount: proposal.lineAmount,
		itemsAmount: proposal.itemsAmount,
		members: [
			...A.map(
				proposal.lineIds,
				(lineId: string): TMemberInput =>
					lineMember(lineId, A.find(lines, (line: TEngineLine): boolean => line.id === lineId)?.amount ?? 0),
			),
			...A.map(
				A.filter(universe.openItems, (item: TEngineItem): boolean => A.includes(proposal.itemIds, item.id)),
				itemMember,
			),
		],
		now,
		actor: null,
	});
	if (proposal.autoConfirm) {
		await confirmGroupWithin(tx, universe, group, deps.clock, SYSTEM_ACTOR);
	}
};

export const runMatching = async (deps: TReconDeps): Promise<TMatchRunSummary> => {
	const universe = await loadBankUniverse(deps.db);
	const lines = await loadOpenLines(deps.db, universe.activeMembers);
	const result = runEngine({
		lines,
		items: universe.openItems,
		consumedReferences: consumedReferences(universe),
		rejectedSignatures: await rejectedSignatures(deps),
	});
	await deps.db.transaction(async (tx: TTx): Promise<void> => {
		await A.reduce(
			result.proposals,
			Promise.resolve(),
			async (previous: Promise<void>, proposal: TProposal): Promise<void> => {
				await previous;
				await persistProposal(tx, deps, universe, lines, proposal);
			},
		);
	});
	const exceptions = await detectExceptions(deps, result.duplicates);
	const confirmed = A.length(
		A.filter(result.proposals, (proposal: TProposal): boolean => proposal.autoConfirm),
	);
	const summary: TMatchRunSummary = {
		proposals: A.length(result.proposals),
		confirmed,
		suggested: A.length(result.proposals) - confirmed,
		duplicates: A.length(result.duplicates),
		unmatched: A.length(result.unmatchedLineIds),
		exceptions,
	};
	deps.logger.info(RECON_LOG_EVENT.MATCHING_RUN, { ...summary, exceptions: { ...exceptions } });
	return summary;
};
