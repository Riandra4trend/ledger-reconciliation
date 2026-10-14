export type TRandom = {
	readonly next: () => number;
	readonly int: (min: number, max: number) => number;
	readonly chance: (probability: number) => boolean;
	readonly pick: <T>(values: ReadonlyArray<T>) => T;
	readonly amount: (min: number, max: number, step: number) => number;
};

const UINT32 = 4_294_967_296;
const MULBERRY_INCREMENT = 0x6d2b79f5;

export const createRandom = (seed: number): TRandom => {
	let state = seed >>> 0;
	const next = (): number => {
		state = (state + MULBERRY_INCREMENT) >>> 0;
		let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
		mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
		return ((mixed ^ (mixed >>> 14)) >>> 0) / UINT32;
	};
	const int = (min: number, max: number): number => min + Math.floor(next() * (max - min + 1));
	return {
		next,
		int,
		chance: (probability: number): boolean => next() < probability,
		pick: <T>(values: ReadonlyArray<T>): T => values[int(0, values.length - 1)] as T,
		amount: (min: number, max: number, step: number): number => {
			const value = Math.exp(Math.log(min) + next() * (Math.log(max) - Math.log(min)));
			return Math.max(step, Math.round(value / step) * step);
		},
	};
};
