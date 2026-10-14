import { A } from "@mobily/ts-belt";

export const isRupiah = (value: number): boolean => Number.isSafeInteger(value);

export const sumRupiah = (values: ReadonlyArray<number>): number =>
	A.reduce(values, 0, (total: number, value: number): number => total + value);

export const sumBy = <T>(items: ReadonlyArray<T>, pick: (item: T) => number): number =>
	A.reduce(items, 0, (total: number, item: T): number => total + pick(item));

export const toRupiah = (value: unknown): number => {
	const parsed = typeof value === "number" ? value : Number(value ?? 0);
	if (!Number.isSafeInteger(parsed)) {
		throw new RangeError(String(value));
	}
	return parsed;
};
