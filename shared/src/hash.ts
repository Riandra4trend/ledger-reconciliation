import { createHash } from "node:crypto";
import { A, D, G } from "@mobily/ts-belt";
import { match } from "ts-pattern";

export const sha256Hex = (input: string | Uint8Array): string =>
	createHash("sha256").update(input).digest("hex");

const byKey = (left: string, right: string): number => (left < right ? -1 : 1);

const sortKeys = (value: unknown): unknown =>
	match(value)
		.when(
			(candidate: unknown): candidate is Date => candidate instanceof Date,
			(date: Date): string => date.toISOString(),
		)
		.when(G.isArray, (items: ReadonlyArray<unknown>): ReadonlyArray<unknown> => A.map(items, sortKeys))
		.when(
			G.isObject,
			(record: Record<string, unknown>): Record<string, unknown> =>
				D.fromPairs(
					A.map(A.sort(D.keys(record), byKey), (key: string): readonly [string, unknown] => [
						key,
						sortKeys(record[key]),
					]),
				),
		)
		.otherwise((other: unknown): unknown => other);

export const canonicalJson = (value: unknown): string => JSON.stringify(sortKeys(value));
