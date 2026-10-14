import { addDays, daysBetween, MATCH_TIER, REASON_CODE } from "@lr/contracts";
import { A } from "@mobily/ts-belt";
import { match } from "ts-pattern";
import { ENGINE } from "./config";
import { buildProposal, isRejected, withoutMatched } from "./proposal";
import type { TEngineItem, TEngineLine, TPool, TProposal, TReason, TTierResult } from "./types";

type TScored = {
	readonly item: TEngineItem;
	readonly score: number;
};

const BASIS = 10_000;

export const fuzzyTolerance = (amount: number): number =>
	Math.max(
		ENGINE.FUZZY_ABSOLUTE,
		Math.floor((Math.abs(amount) * ENGINE.FUZZY_RELATIVE_BASIS_POINTS) / BASIS),
	);

const inWindow = (line: TEngineLine, item: TEngineItem): boolean =>
	line.bookedOn >= addDays(item.expectedOn, -ENGINE.DATE_SLACK_DAYS) &&
	line.bookedOn <= addDays(item.windowEnd, ENGINE.DATE_SLACK_DAYS);

const score = (line: TEngineLine, item: TEngineItem, limit: number): number => {
	const amountFit = 1 - Math.abs(line.amount - item.expectedAmount) / (limit + 1);
	const span = Math.max(1, daysBetween(item.expectedOn, item.windowEnd) + 1);
	const dateFit = 1 - Math.min(1, Math.abs(daysBetween(item.expectedOn, line.bookedOn)) / span);
	return ENGINE.FUZZY_AMOUNT_WEIGHT * amountFit + ENGINE.FUZZY_DATE_WEIGHT * dateFit;
};

const amountReason = (line: TEngineLine, item: TEngineItem, limit: number): TReason =>
	match(line.amount - item.expectedAmount)
		.when(
			(difference: number): boolean => difference === 0 && item.feeAmount !== 0,
			(): TReason => ({
				code: REASON_CODE.AMOUNT_NET_OF_FEE,
				params: { gross: item.grossAmount, fee: item.feeAmount },
			}),
		)
		.with(0, (): TReason => ({ code: REASON_CODE.AMOUNT_EXACT, params: { amount: line.amount } }))
		.otherwise(
			(difference: number): TReason => ({
				code: REASON_CODE.AMOUNT_WITHIN_TOLERANCE,
				params: { difference, tolerance: limit },
			}),
		);

const proposalFor = (line: TEngineLine, ranked: ReadonlyArray<TScored>, limit: number): TProposal | null => {
	const [best, second] = ranked;
	if (best === undefined) {
		return null;
	}
	const rivals = A.filter(
		ranked,
		(entry: TScored): boolean => entry !== best && best.score - entry.score < ENGINE.FUZZY_MARGIN,
	);
	const ambiguous = second !== undefined && !A.isEmpty(rivals);
	const confidence =
		ENGINE.CONFIDENCE_FUZZY_FLOOR +
		ENGINE.CONFIDENCE_FUZZY_SPAN * best.score -
		(ambiguous ? ENGINE.AMBIGUITY_PENALTY : 0);
	return buildProposal({
		tier: MATCH_TIER.FUZZY,
		line,
		items: [best.item],
		confidence: Math.min(confidence, ENGINE.AUTO_CONFIRM - 1),
		reasons: [
			amountReason(line, best.item, limit),
			{
				code: REASON_CODE.DATE_IN_WINDOW,
				params: {
					days: daysBetween(best.item.expectedOn, line.bookedOn),
					window: daysBetween(best.item.expectedOn, best.item.windowEnd),
				},
			},
			ambiguous
				? { code: REASON_CODE.AMBIGUOUS, params: { count: A.length(rivals) + 1 } }
				: { code: REASON_CODE.UNIQUE_CANDIDATE, params: { count: A.length(ranked) } },
		],
		alternatives: A.map(rivals, (entry: TScored): ReadonlyArray<string> => [entry.item.id]),
	});
};

const visit =
	(rejected: ReadonlyArray<string>): ((state: TTierResult, line: TEngineLine) => TTierResult) =>
	(state: TTierResult, line: TEngineLine): TTierResult => {
		const limit = fuzzyTolerance(line.amount);
		const candidates = A.filter(
			state.pool.items,
			(item: TEngineItem): boolean =>
				Math.sign(item.expectedAmount) === Math.sign(line.amount) &&
				Math.abs(line.amount - item.expectedAmount) <= limit &&
				inWindow(line, item),
		);
		const ranked = A.sort(
			A.map(candidates, (item: TEngineItem): TScored => ({ item, score: score(line, item, limit) })),
			(left: TScored, right: TScored): number =>
				right.score - left.score || (left.item.id < right.item.id ? -1 : 1),
		);
		const proposal = proposalFor(line, ranked, limit);
		return proposal === null || isRejected(proposal, rejected)
			? state
			: {
					pool: withoutMatched(state.pool, proposal),
					proposals: A.append(state.proposals, proposal),
					duplicates: state.duplicates,
				};
	};

export const fuzzyTier = (pool: TPool, rejected: ReadonlyArray<string>): TTierResult =>
	A.reduce(pool.lines, { pool, proposals: [], duplicates: [] } as TTierResult, visit(rejected));
