import { A } from "@mobily/ts-belt";

export type TSubsetCandidate = {
	readonly id: string;
	readonly amount: number;
};

export type TSubsetQuery = {
	readonly target: number;
	readonly candidates: ReadonlyArray<TSubsetCandidate>;
	readonly baseTolerance: number;
	readonly tolerancePerItem: number;
	readonly minSize: number;
	readonly maxSize: number;
	readonly maxNodes: number;
	readonly maxSolutions: number;
};

export type TSubsetAnswer = {
	readonly solutions: ReadonlyArray<ReadonlyArray<string>>;
	readonly size: number | null;
	readonly explored: number;
	readonly exhausted: boolean;
};

type TSearch = {
	readonly values: ReadonlyArray<number>;
	readonly ids: ReadonlyArray<string>;
	readonly upper: ReadonlyArray<ReadonlyArray<number>>;
	readonly lower: ReadonlyArray<ReadonlyArray<number>>;
	readonly target: number;
	readonly tolerance: number;
	readonly size: number;
	readonly maxNodes: number;
	readonly maxSolutions: number;
	explored: number;
	readonly found: Array<ReadonlyArray<string>>;
};

const byMagnitude = (left: TSubsetCandidate, right: TSubsetCandidate): number =>
	Math.abs(right.amount) - Math.abs(left.amount) || (left.id < right.id ? -1 : 1);

const ascending = (left: number, right: number): number => left - right;

const extremes = (
	values: ReadonlyArray<number>,
	maxSize: number,
	pickLargest: boolean,
): ReadonlyArray<ReadonlyArray<number>> =>
	A.makeWithIndex(A.length(values) + 1, (start: number): ReadonlyArray<number> => {
		const suffix = A.sort(A.drop(values, start), ascending);
		const ordered = pickLargest ? A.reverse(suffix) : suffix;
		return A.makeWithIndex(maxSize + 1, (count: number): number =>
			count > A.length(ordered)
				? Number.NaN
				: A.reduce(A.take(ordered, count), 0, (sum: number, value: number): number => sum + value),
		);
	});

const explore = (
	search: TSearch,
	start: number,
	depth: number,
	sum: number,
	picked: ReadonlyArray<number>,
): void => {
	search.explored += 1;
	const remaining = search.size - depth;
	if (remaining === 0) {
		if (Math.abs(sum - search.target) <= search.tolerance) {
			search.found.push(A.map(picked, (index: number): string => search.ids[index] ?? ""));
		}
		return;
	}
	const high = search.upper[start]?.[remaining] ?? Number.NaN;
	const low = search.lower[start]?.[remaining] ?? Number.NaN;
	const unreachable =
		Number.isNaN(high) ||
		sum + high < search.target - search.tolerance ||
		sum + low > search.target + search.tolerance;
	if (unreachable) {
		return;
	}
	A.forEach(A.range(start, A.length(search.values) - remaining), (index: number): void => {
		if (search.found.length < search.maxSolutions && search.explored <= search.maxNodes) {
			explore(search, index + 1, depth + 1, sum + (search.values[index] ?? 0), A.append(picked, index));
		}
	});
};

export const solveSubsetSum = (query: TSubsetQuery): TSubsetAnswer => {
	const sorted = A.sort(query.candidates, byMagnitude);
	const values = A.map(sorted, (candidate: TSubsetCandidate): number => candidate.amount);
	const ids = A.map(sorted, (candidate: TSubsetCandidate): string => candidate.id);
	const upper = extremes(values, query.maxSize, true);
	const lower = extremes(values, query.maxSize, false);
	const sizes = A.range(query.minSize, Math.min(query.maxSize, A.length(values)));
	return A.reduce(
		sizes,
		{ solutions: [], size: null, explored: 0, exhausted: false } as TSubsetAnswer,
		(answer: TSubsetAnswer, size: number): TSubsetAnswer => {
			if (answer.size !== null || answer.exhausted) {
				return answer;
			}
			const search: TSearch = {
				values,
				ids,
				upper,
				lower,
				target: query.target,
				tolerance: query.baseTolerance + query.tolerancePerItem * size,
				size,
				maxNodes: query.maxNodes - answer.explored,
				maxSolutions: query.maxSolutions,
				explored: 0,
				found: [],
			};
			explore(search, 0, 0, 0, []);
			return {
				solutions: search.found,
				size: search.found.length > 0 ? size : null,
				explored: answer.explored + search.explored,
				exhausted: search.explored > search.maxNodes,
			};
		},
	);
};
