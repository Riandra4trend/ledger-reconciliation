import {
	ITEM_KIND,
	MATCH_TIER,
	PROVIDER_PROFILE,
	REASON_CODE,
	wibDayStart,
	wibNextDayStart,
} from "@lr/contracts";
import { A } from "@mobily/ts-belt";
import { ENGINE } from "./config";
import { buildProposal, isRejected, itemsTotal, tolerance, withoutMatched } from "./proposal";
import { settlementWindowOf, type TSettlementWindow } from "./references";
import { solveSubsetSum, type TSubsetCandidate } from "./subset-sum";
import type { TEngineItem, TEngineLine, TPool, TProposal, TReason, TTierResult } from "./types";

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;

type TBounds = {
	readonly from: number;
	readonly to: number;
};

const boundsOf = (window: TSettlementWindow): TBounds => {
	const cutoff = PROVIDER_PROFILE[window.provider].cutoffHourWib * HOUR_MS;
	return {
		from: wibDayStart(window.businessDate).getTime() + cutoff,
		to: wibNextDayStart(window.businessDate).getTime() + cutoff,
	};
};

const instant = (item: TEngineItem): number => Date.parse(item.occurredAt);
const between = (value: number, from: number, to: number): boolean => value >= from && value < to;

const providerCaptures = (pool: TPool, window: TSettlementWindow): ReadonlyArray<TEngineItem> =>
	A.filter(
		pool.items,
		(item: TEngineItem): boolean => item.kind === ITEM_KIND.CAPTURE && item.provider === window.provider,
	);

const windowReason = (window: TSettlementWindow, base: ReadonlyArray<TEngineItem>): TReason => ({
	code: REASON_CODE.CUTOFF_WINDOW,
	params: {
		provider: window.provider,
		date: window.businessDate,
		count: A.length(base),
		expected: itemsTotal(base),
	},
});

const exactProposal = (
	line: TEngineLine,
	window: TSettlementWindow,
	base: ReadonlyArray<TEngineItem>,
): TProposal => {
	const difference = line.amount - itemsTotal(base);
	return buildProposal({
		tier: MATCH_TIER.RULE,
		line,
		items: base,
		confidence: ENGINE.CONFIDENCE_WINDOW,
		reasons: [
			windowReason(window, base),
			difference === 0
				? { code: REASON_CODE.AMOUNT_EXACT, params: { amount: line.amount } }
				: {
						code: REASON_CODE.AMOUNT_WITHIN_TOLERANCE,
						params: { difference, tolerance: tolerance(A.length(base)) },
					},
		],
	});
};

const boundaryCandidates = (
	captures: ReadonlyArray<TEngineItem>,
	base: ReadonlyArray<TEngineItem>,
	bounds: TBounds,
): ReadonlyArray<TSubsetCandidate> => {
	const edge = ENGINE.BOUNDARY_HOURS * HOUR_MS;
	const adds = A.filter(captures, (item: TEngineItem): boolean => {
		const at = instant(item);
		return (
			between(at, bounds.from - ENGINE.LEFTOVER_LOOKBACK_DAYS * DAY_MS, bounds.from) ||
			between(at, bounds.to, bounds.to + edge)
		);
	});
	const removes = A.filter(base, (item: TEngineItem): boolean => {
		const at = instant(item);
		return between(at, bounds.from, bounds.from + edge) || between(at, bounds.to - edge, bounds.to);
	});
	return [
		...A.map(adds, (item: TEngineItem): TSubsetCandidate => ({ id: item.id, amount: item.expectedAmount })),
		...A.map(
			removes,
			(item: TEngineItem): TSubsetCandidate => ({ id: item.id, amount: -item.expectedAmount }),
		),
	];
};

const adjustedProposal = (
	line: TEngineLine,
	window: TSettlementWindow,
	captures: ReadonlyArray<TEngineItem>,
	base: ReadonlyArray<TEngineItem>,
	bounds: TBounds,
): TProposal | null => {
	const difference = line.amount - itemsTotal(base);
	const answer = solveSubsetSum({
		target: difference,
		candidates: boundaryCandidates(captures, base, bounds),
		baseTolerance: tolerance(A.length(base)),
		tolerancePerItem: ENGINE.TOLERANCE_PER_ITEM,
		minSize: 1,
		maxSize: ENGINE.WINDOW_ADJUST_MAX_SIZE,
		maxNodes: ENGINE.SUBSET_MAX_NODES,
		maxSolutions: ENGINE.SUBSET_MAX_SOLUTIONS,
	});
	const [chosen] = answer.solutions;
	if (chosen === undefined || answer.size === null) {
		return null;
	}
	const ambiguous = A.length(answer.solutions) > 1;
	const baseIds = A.map(base, (item: TEngineItem): string => item.id);
	const adjust = (solution: ReadonlyArray<string>): ReadonlyArray<string> => [
		...A.reject(baseIds, (id: string): boolean => A.includes(solution, id)),
		...A.filter(solution, (id: string): boolean => !A.includes(baseIds, id)),
	];
	const items = A.filter(captures, (item: TEngineItem): boolean => A.includes(adjust(chosen), item.id));
	const added = A.length(A.filter(chosen, (id: string): boolean => !A.includes(baseIds, id)));
	return buildProposal({
		tier: MATCH_TIER.SUBSET,
		line,
		items,
		confidence: ambiguous
			? ENGINE.CONFIDENCE_AMBIGUOUS
			: ENGINE.CONFIDENCE_WINDOW_ADJUSTED - (answer.size - 1) * ENGINE.SIZE_PENALTY,
		reasons: [
			windowReason(window, base),
			{
				code: REASON_CODE.WINDOW_ADJUSTED,
				params: { added, removed: answer.size - added, difference },
			},
			{ code: REASON_CODE.SUBSET_SUM, params: { count: answer.size, explored: answer.explored } },
			...(ambiguous ? [{ code: REASON_CODE.AMBIGUOUS, params: { count: A.length(answer.solutions) } }] : []),
		],
		alternatives: ambiguous ? A.map(A.drop(answer.solutions, 1), adjust) : [],
	});
};

const visit =
	(rejected: ReadonlyArray<string>): ((state: TTierResult, line: TEngineLine) => TTierResult) =>
	(state: TTierResult, line: TEngineLine): TTierResult => {
		const window = line.amount > 0 ? settlementWindowOf(line.description) : null;
		if (window === null) {
			return state;
		}
		const bounds = boundsOf(window);
		const captures = providerCaptures(state.pool, window);
		const base = A.filter(captures, (item: TEngineItem): boolean =>
			between(instant(item), bounds.from, bounds.to),
		);
		const exact = Math.abs(line.amount - itemsTotal(base)) <= tolerance(A.length(base));
		const proposal =
			!A.isEmpty(base) && exact
				? exactProposal(line, window, base)
				: adjustedProposal(line, window, captures, base, bounds);
		return proposal === null || isRejected(proposal, rejected)
			? state
			: {
					pool: withoutMatched(state.pool, proposal),
					proposals: A.append(state.proposals, proposal),
					duplicates: state.duplicates,
				};
	};

export const windowTier = (pool: TPool, rejected: ReadonlyArray<string>): TTierResult =>
	A.reduce(pool.lines, { pool, proposals: [], duplicates: [] } as TTierResult, visit(rejected));
