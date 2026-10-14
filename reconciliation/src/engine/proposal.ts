import { sumBy, type TMatchTier } from "@lr/contracts";
import { A } from "@mobily/ts-belt";
import { ENGINE } from "./config";
import type { TEngineItem, TEngineLine, TPool, TProposal, TReason } from "./types";

const LINES = "lines:";
const ITEMS = ";items:";
const COMMA = ",";

const sortedIds = (ids: ReadonlyArray<string>): string =>
	A.join(
		A.sort(ids, (a, b): number => (a < b ? -1 : 1)),
		COMMA,
	);

export const matchSignature = (lineIds: ReadonlyArray<string>, itemIds: ReadonlyArray<string>): string =>
	`${LINES}${sortedIds(lineIds)}${ITEMS}${sortedIds(itemIds)}`;

export type TProposalDraft = {
	readonly tier: TMatchTier;
	readonly line: TEngineLine;
	readonly items: ReadonlyArray<TEngineItem>;
	readonly confidence: number;
	readonly reasons: ReadonlyArray<TReason>;
	readonly alternatives?: ReadonlyArray<ReadonlyArray<string>>;
};

export const itemsTotal = (items: ReadonlyArray<TEngineItem>): number =>
	sumBy(items, (item: TEngineItem): number => item.expectedAmount);

export const buildProposal = (draft: TProposalDraft): TProposal => {
	const itemsAmount = itemsTotal(draft.items);
	const confidence = Math.max(0, Math.min(ENGINE.CONFIDENCE_EXACT, Math.round(draft.confidence)));
	return {
		tier: draft.tier,
		lineIds: [draft.line.id],
		itemIds: A.map(draft.items, (item: TEngineItem): string => item.id),
		confidence,
		reasons: draft.reasons,
		alternatives: draft.alternatives ?? [],
		lineAmount: draft.line.amount,
		itemsAmount,
		difference: draft.line.amount - itemsAmount,
		autoConfirm: confidence >= ENGINE.AUTO_CONFIRM,
	};
};

export const withoutMatched = (pool: TPool, proposal: TProposal): TPool => ({
	lines: A.reject(pool.lines, (line: TEngineLine): boolean => A.includes(proposal.lineIds, line.id)),
	items: A.reject(pool.items, (item: TEngineItem): boolean => A.includes(proposal.itemIds, item.id)),
});

export const isRejected = (proposal: TProposal, rejected: ReadonlyArray<string>): boolean =>
	A.includes(rejected, matchSignature(proposal.lineIds, proposal.itemIds));

export const tolerance = (count: number): number => ENGINE.TOLERANCE_PER_ITEM * Math.max(1, count);
