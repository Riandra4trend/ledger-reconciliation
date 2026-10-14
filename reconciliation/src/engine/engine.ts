import { A } from "@mobily/ts-belt";
import { fuzzyTier } from "./tier-fuzzy";
import { referenceTier } from "./tier-reference";
import { subsetTier } from "./tier-subset";
import { windowTier } from "./tier-window";
import type { TEngineInput, TEngineItem, TEngineLine, TEngineResult, TPool, TTierResult } from "./types";

const byLine = (left: TEngineLine, right: TEngineLine): number =>
	left.bookedOn.localeCompare(right.bookedOn) ||
	left.id.localeCompare(right.id, undefined, { numeric: true });

const byItem = (left: TEngineItem, right: TEngineItem): number =>
	left.occurredAt.localeCompare(right.occurredAt) || left.id.localeCompare(right.id);

const chain = (previous: TTierResult, next: (pool: TPool) => TTierResult): TTierResult => {
	const result = next(previous.pool);
	return {
		pool: result.pool,
		proposals: A.concat(previous.proposals, result.proposals),
		duplicates: A.concat(previous.duplicates, result.duplicates),
	};
};

export const runEngine = (input: TEngineInput): TEngineResult => {
	const pool: TPool = { lines: A.sort(input.lines, byLine), items: A.sort(input.items, byItem) };
	const rejected = input.rejectedSignatures;
	const result = A.reduce(
		[
			(current: TPool): TTierResult => referenceTier(current, input.consumedReferences, rejected),
			(current: TPool): TTierResult => windowTier(current, rejected),
			(current: TPool): TTierResult => fuzzyTier(current, rejected),
			(current: TPool): TTierResult => subsetTier(current, rejected),
		],
		{ pool, proposals: [], duplicates: [] } as TTierResult,
		chain,
	);
	return {
		proposals: result.proposals,
		duplicates: result.duplicates,
		unmatchedLineIds: A.map(result.pool.lines, (line: TEngineLine): string => line.id),
	};
};
