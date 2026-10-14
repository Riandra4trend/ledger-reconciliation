import { daysBetween, ITEM_KIND, MATCH_TIER, REASON_CODE } from "@lr/contracts";
import { A } from "@mobily/ts-belt";
import { match } from "ts-pattern";
import { ENGINE } from "./config";
import { buildProposal, isRejected, tolerance, withoutMatched } from "./proposal";
import { extractReferences } from "./references";
import type { TEngineItem, TEngineLine, TPool, TProposal, TReason, TTierResult } from "./types";

type TAmountVerdict = {
	readonly reason: TReason;
	readonly confidence: number;
};

type TState = TTierResult & {
	readonly consumed: ReadonlyArray<string>;
};

const closeness =
	(line: TEngineLine): ((item: TEngineItem) => number) =>
	(item: TEngineItem): number =>
		Math.abs(line.amount - item.expectedAmount) * 1_000 +
		Math.abs(daysBetween(item.expectedOn, line.bookedOn));

const amountReason = (line: TEngineLine, item: TEngineItem): TAmountVerdict => {
	const difference = line.amount - item.expectedAmount;
	return match(difference)
		.when(
			(value: number): boolean => value === 0 && item.kind === ITEM_KIND.CAPTURE && item.feeAmount !== 0,
			(): TAmountVerdict => ({
				reason: {
					code: REASON_CODE.AMOUNT_NET_OF_FEE,
					params: { gross: item.grossAmount, fee: item.feeAmount },
				},
				confidence: ENGINE.CONFIDENCE_NET_OF_FEE,
			}),
		)
		.with(
			0,
			(): TAmountVerdict => ({
				reason: { code: REASON_CODE.AMOUNT_EXACT, params: { amount: line.amount } },
				confidence: ENGINE.CONFIDENCE_EXACT,
			}),
		)
		.when(
			(value: number): boolean => Math.abs(value) <= tolerance(1),
			(): TAmountVerdict => ({
				reason: {
					code: REASON_CODE.AMOUNT_WITHIN_TOLERANCE,
					params: { difference, tolerance: tolerance(1) },
				},
				confidence: ENGINE.CONFIDENCE_WITHIN_TOLERANCE,
			}),
		)
		.otherwise(
			(): TAmountVerdict => ({
				reason: { code: REASON_CODE.AMOUNT_DIFFERS, params: { difference, expected: item.expectedAmount } },
				confidence: ENGINE.CONFIDENCE_REFERENCE_DIFFERS,
			}),
		);
};

const proposalFor = (line: TEngineLine, item: TEngineItem, reference: string): TProposal => {
	const amount = amountReason(line, item);
	return buildProposal({
		tier: MATCH_TIER.REFERENCE,
		line,
		items: [item],
		confidence: amount.confidence,
		reasons: [{ code: REASON_CODE.REFERENCE_EXACT, params: { reference } }, amount.reason],
	});
};

const visit =
	(rejected: ReadonlyArray<string>): ((state: TState, line: TEngineLine) => TState) =>
	(state: TState, line: TEngineLine): TState => {
		const references = extractReferences(line.description);
		if (A.isEmpty(references)) {
			return state;
		}
		const candidates = A.filter(state.pool.items, (item: TEngineItem): boolean =>
			A.some(item.references, (reference: string): boolean => A.includes(references, reference)),
		);
		const best = A.head(A.sortBy(candidates, closeness(line)));
		if (best === undefined || best === null) {
			const repeated = A.find(references, (reference: string): boolean =>
				A.includes(state.consumed, reference),
			);
			return repeated === undefined || repeated === null
				? state
				: {
						...state,
						pool: {
							...state.pool,
							lines: A.reject(state.pool.lines, (other: TEngineLine): boolean => other.id === line.id),
						},
						duplicates: A.append(state.duplicates, { lineId: line.id, reference: repeated }),
					};
		}
		const shared =
			A.find(references, (reference: string): boolean => A.includes(best.references, reference)) ?? "";
		const proposal = proposalFor(line, best, shared);
		return isRejected(proposal, rejected)
			? state
			: {
					pool: withoutMatched(state.pool, proposal),
					proposals: A.append(state.proposals, proposal),
					duplicates: state.duplicates,
					consumed: A.concat(state.consumed, best.references),
				};
	};

export const referenceTier = (
	pool: TPool,
	consumed: ReadonlyArray<string>,
	rejected: ReadonlyArray<string>,
): TTierResult => {
	const result = A.reduce(
		pool.lines,
		{ pool, proposals: [], duplicates: [], consumed } as TState,
		visit(rejected),
	);
	return { pool: result.pool, proposals: result.proposals, duplicates: result.duplicates };
};
