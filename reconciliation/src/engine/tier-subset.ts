import { addDays, daysBetween, ITEM_KIND, MATCH_TIER, PROVIDER_PROFILE, REASON_CODE } from "@lr/contracts";
import { A } from "@mobily/ts-belt";
import { ENGINE } from "./config";
import { buildProposal, isRejected, withoutMatched } from "./proposal";
import { detectProvider } from "./references";
import { solveSubsetSum, type TSubsetCandidate } from "./subset-sum";
import type { TEngineItem, TEngineLine, TPool, TProposal, TTierResult } from "./types";

const lookbackDays = (item: TEngineItem): number =>
	PROVIDER_PROFILE[item.provider].settlementLagDays + PROVIDER_PROFILE[item.provider].settlementGraceDays;

export const subsetCandidates = (pool: TPool, line: TEngineLine): ReadonlyArray<TEngineItem> => {
	const provider = detectProvider(line.description);
	const eligible = A.filter(
		pool.items,
		(item: TEngineItem): boolean =>
			item.kind === ITEM_KIND.CAPTURE &&
			item.expectedAmount > 0 &&
			(provider === null || item.provider === provider) &&
			item.expectedOn <= addDays(line.bookedOn, ENGINE.DATE_SLACK_DAYS) &&
			item.expectedOn >= addDays(line.bookedOn, -(lookbackDays(item) + ENGINE.DATE_SLACK_DAYS)),
	);
	const nearest = A.sort(eligible, (left: TEngineItem, right: TEngineItem): number => {
		const gap =
			Math.abs(daysBetween(left.expectedOn, line.bookedOn)) -
			Math.abs(daysBetween(right.expectedOn, line.bookedOn));
		return gap || (left.id < right.id ? -1 : 1);
	});
	return A.take(nearest, ENGINE.SUBSET_MAX_CANDIDATES);
};

const proposalFor = (line: TEngineLine, candidates: ReadonlyArray<TEngineItem>): TProposal | null => {
	const answer = solveSubsetSum({
		target: line.amount,
		candidates: A.map(
			candidates,
			(item: TEngineItem): TSubsetCandidate => ({ id: item.id, amount: item.expectedAmount }),
		),
		baseTolerance: 0,
		tolerancePerItem: ENGINE.TOLERANCE_PER_ITEM,
		minSize: ENGINE.SUBSET_MIN_SIZE,
		maxSize: ENGINE.SUBSET_MAX_SIZE,
		maxNodes: ENGINE.SUBSET_MAX_NODES,
		maxSolutions: ENGINE.SUBSET_MAX_SOLUTIONS,
	});
	const [chosen] = answer.solutions;
	if (chosen === undefined || answer.size === null) {
		return null;
	}
	const ambiguous = A.length(answer.solutions) > 1;
	const items = A.filter(candidates, (item: TEngineItem): boolean => A.includes(chosen, item.id));
	return buildProposal({
		tier: MATCH_TIER.SUBSET,
		line,
		items,
		confidence: ambiguous
			? ENGINE.CONFIDENCE_AMBIGUOUS
			: ENGINE.CONFIDENCE_SUBSET - (answer.size - ENGINE.SUBSET_MIN_SIZE) * ENGINE.SIZE_PENALTY,
		reasons: [
			{
				code: REASON_CODE.SUBSET_SUM,
				params: { count: answer.size, explored: answer.explored, candidates: A.length(candidates) },
			},
			...(ambiguous ? [{ code: REASON_CODE.AMBIGUOUS, params: { count: A.length(answer.solutions) } }] : []),
		],
		alternatives: A.drop(answer.solutions, 1),
	});
};

const visit =
	(rejected: ReadonlyArray<string>): ((state: TTierResult, line: TEngineLine) => TTierResult) =>
	(state: TTierResult, line: TEngineLine): TTierResult => {
		const proposal = line.amount > 0 ? proposalFor(line, subsetCandidates(state.pool, line)) : null;
		return proposal === null || isRejected(proposal, rejected)
			? state
			: {
					pool: withoutMatched(state.pool, proposal),
					proposals: A.append(state.proposals, proposal),
					duplicates: state.duplicates,
				};
	};

export const subsetTier = (pool: TPool, rejected: ReadonlyArray<string>): TTierResult =>
	A.reduce(pool.lines, { pool, proposals: [], duplicates: [] } as TTierResult, visit(rejected));
