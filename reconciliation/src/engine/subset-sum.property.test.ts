import { sumBy } from "@lr/contracts";
import { A } from "@mobily/ts-belt";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { solveSubsetSum, type TSubsetCandidate } from "./subset-sum";

const bruteForceMinimum = (
	candidates: ReadonlyArray<TSubsetCandidate>,
	target: number,
	maxSize: number,
): number | null => {
	const sizes = A.range(1, Math.min(maxSize, candidates.length));
	const subsets = (start: number, size: number, sum: number): boolean =>
		size === 0
			? sum === target
			: A.some(A.range(start, candidates.length - size), (index): boolean =>
					subsets(index + 1, size - 1, sum + (candidates[index]?.amount ?? 0)),
				);
	return A.find(sizes, (size): boolean => subsets(0, size, 0)) ?? null;
};

describe("bounded subset-sum", (): void => {
	it("returns only sound subsets and finds the smallest planted one", (): void => {
		fc.assert(
			fc.property(
				fc.array(fc.integer({ min: 1_000, max: 2_000_000 }), { minLength: 2, maxLength: 12 }),
				fc.array(fc.nat(), { minLength: 1, maxLength: 4 }),
				(amounts, plant): void => {
					const candidates = A.mapWithIndex(
						amounts,
						(index: number, amount: number): TSubsetCandidate => ({ id: `x${index}`, amount }),
					);
					const planted = A.uniq(A.map(plant, (n): number => n % candidates.length));
					const target = sumBy(planted, (index): number => candidates[index]?.amount ?? 0);
					const answer = solveSubsetSum({
						target,
						candidates,
						baseTolerance: 0,
						tolerancePerItem: 0,
						minSize: 1,
						maxSize: 4,
						maxNodes: 1_000_000,
						maxSolutions: 3,
					});
					A.forEach(answer.solutions, (solution): void => {
						expect(A.uniq(solution).length).toBe(solution.length);
						expect(
							sumBy(solution, (id): number => A.find(candidates, (c): boolean => c.id === id)?.amount ?? 0),
						).toBe(target);
					});
					expect(answer.size).not.toBeNull();
					expect(answer.size).toBeLessThanOrEqual(planted.length);
					expect(answer.size).toBe(bruteForceMinimum(candidates, target, 4));
				},
			),
			{ numRuns: 300 },
		);
	});
});
