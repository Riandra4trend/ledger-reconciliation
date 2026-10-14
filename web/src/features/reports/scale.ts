import { A } from "@mobily/ts-belt";

const STEPS: ReadonlyArray<number> = [1, 2, 2.5, 5, 10];
const DEFAULT_TICKS = 4;

export const niceMax = (value: number): number => {
	if (value <= 0) {
		return 1;
	}
	const magnitude = 10 ** Math.floor(Math.log10(value));
	const step = A.find(STEPS, (candidate: number): boolean => candidate * magnitude >= value) ?? 10;
	return step * magnitude;
};

export const ticks = (max: number, count: number = DEFAULT_TICKS): ReadonlyArray<number> =>
	A.makeWithIndex(count + 1, (index: number): number => (max / count) * index);

export const scaleLinear =
	(domainMax: number, rangeSize: number): ((value: number) => number) =>
	(value: number): number =>
		domainMax === 0 ? 0 : (Math.max(0, value) / domainMax) * rangeSize;

export const heatStep = (value: number, max: number, steps: number): number =>
	value <= 0 || max <= 0 ? -1 : Math.min(steps - 1, Math.floor((value / max) * steps * 0.999));
