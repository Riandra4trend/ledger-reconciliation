import { PROVIDER, sumBy, type TProvider } from "@lr/contracts";
import { A } from "@mobily/ts-belt";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { runEngine } from "./engine";
import { batchItem, captureItem, statementLine } from "./fixtures";
import { tolerance } from "./proposal";
import type { TEngineItem, TEngineLine, TProposal } from "./types";

const PROVIDERS: ReadonlyArray<TProvider> = [PROVIDER.QRIS, PROVIDER.VA, PROVIDER.EWALLET];
const DESCRIPTIONS = [
	"QRISDEMO STL QRS-20261004-01",
	"QRISDEMO SETTLEMENT MANUAL",
	"DOMPETDEMO STL 20261005",
	"TRF VA 7770100000000042",
	"TRF VA PEMBAYARAN",
	"SETORAN TUNAI",
	"BIAYA ADM",
];

const captureArb = (index: number): fc.Arbitrary<TEngineItem> =>
	fc
		.record({
			provider: fc.constantFrom(...PROVIDERS),
			gross: fc.constantFrom(25_000, 50_000, 87_500, 100_000, 152_000, 250_000, 300_000),
			hour: fc.integer({ min: 0, max: 71 }),
			va: fc.boolean(),
		})
		.map(
			({ provider, gross, hour, va }): TEngineItem =>
				captureItem({
					id: `c-${index}`,
					provider,
					gross,
					at: new Date(Date.parse("2026-10-03T00:00:00+07:00") + hour * 3_600_000).toISOString(),
					references: va ? ["7770100000000042"] : [`c-${index}`],
				}),
		);

const itemsArb: fc.Arbitrary<ReadonlyArray<TEngineItem>> = fc
	.integer({ min: 0, max: 14 })
	.chain(
		(count: number): fc.Arbitrary<Array<TEngineItem>> =>
			fc.tuple(...A.makeWithIndex(count, (index: number): fc.Arbitrary<TEngineItem> => captureArb(index))),
	)
	.chain(
		(captures: Array<TEngineItem>): fc.Arbitrary<Array<TEngineItem>> =>
			fc
				.boolean()
				.map(
					(withBatch): Array<TEngineItem> =>
						withBatch
							? [...captures, batchItem("QRS-20261004-01", PROVIDER.QRIS, 248_712, "2026-10-05")]
							: captures,
				),
	);

const linesArb = (items: ReadonlyArray<TEngineItem>): fc.Arbitrary<ReadonlyArray<TEngineLine>> =>
	fc
		.array(
			fc.record({
				day: fc.integer({ min: 3, max: 8 }),
				description: fc.constantFrom(...DESCRIPTIONS),
				pick: fc.array(fc.nat(), { maxLength: 3 }),
				noise: fc.constantFrom(0, 0, 0, 1, -7_500, 4_000),
			}),
			{ maxLength: 10 },
		)
		.map(
			(specs): ReadonlyArray<TEngineLine> =>
				A.mapWithIndex(specs, (index, spec): TEngineLine => {
					const picked = A.uniq(
						A.filterMap(spec.pick, (n): TEngineItem | undefined => items[n % Math.max(1, items.length)]),
					);
					const amount = sumBy(picked, (item): number => item.expectedAmount) + spec.noise;
					return statementLine(
						`L${index}`,
						`2026-10-0${spec.day}`,
						amount === 0 ? 10_000 : amount,
						spec.description,
					);
				}),
		);

type TEngineScenario = {
	readonly items: ReadonlyArray<TEngineItem>;
	readonly lines: ReadonlyArray<TEngineLine>;
};

type TKeyed<T> = {
	readonly value: T;
	readonly key: number;
};

const scenarioArb: fc.Arbitrary<TEngineScenario> = itemsArb.chain(
	(items: ReadonlyArray<TEngineItem>): fc.Arbitrary<TEngineScenario> =>
		linesArb(items).map((lines: ReadonlyArray<TEngineLine>): TEngineScenario => ({ items, lines })),
);

const allIds = (
	proposals: ReadonlyArray<TProposal>,
	pick: (proposal: TProposal) => ReadonlyArray<string>,
): ReadonlyArray<string> => A.flat(A.map(proposals, pick));

describe("matching engine properties", (): void => {
	it("never uses a statement line or a ledger item twice, and accounts for every line exactly once", (): void => {
		fc.assert(
			fc.property(scenarioArb, ({ items, lines }): void => {
				const result = runEngine({ lines, items, consumedReferences: [], rejectedSignatures: [] });
				const usedLines = allIds(result.proposals, (proposal): ReadonlyArray<string> => proposal.lineIds);
				const usedItems = allIds(result.proposals, (proposal): ReadonlyArray<string> => proposal.itemIds);
				expect(A.uniq(usedLines).length).toBe(usedLines.length);
				expect(A.uniq(usedItems).length).toBe(usedItems.length);
				const accounted = [
					...usedLines,
					...A.map(result.duplicates, (d): string => d.lineId),
					...result.unmatchedLineIds,
				];
				expect(A.sort(accounted, (a, b): number => a.localeCompare(b))).toEqual(
					A.sort(
						A.map(lines, (line): string => line.id),
						(a, b): number => a.localeCompare(b),
					),
				);
			}),
			{ numRuns: 300 },
		);
	});

	it("reports each proposal's difference honestly and auto-confirms only within tolerance", (): void => {
		fc.assert(
			fc.property(scenarioArb, ({ items, lines }): void => {
				const result = runEngine({ lines, items, consumedReferences: [], rejectedSignatures: [] });
				A.forEach(result.proposals, (proposal): void => {
					const expected = sumBy(
						A.filter(items, (item): boolean => A.includes(proposal.itemIds, item.id)),
						(item): number => item.expectedAmount,
					);
					expect(proposal.itemsAmount).toBe(expected);
					expect(proposal.difference).toBe(proposal.lineAmount - expected);
					expect(proposal.confidence).toBeGreaterThanOrEqual(0);
					expect(proposal.confidence).toBeLessThanOrEqual(1000);
					if (proposal.autoConfirm) {
						expect(Math.abs(proposal.difference)).toBeLessThanOrEqual(tolerance(proposal.itemIds.length));
					}
				});
			}),
			{ numRuns: 300 },
		);
	});

	it("gives the same answer whatever order the inputs arrive in", (): void => {
		fc.assert(
			fc.property(scenarioArb, fc.integer(), ({ items, lines }, seed): void => {
				const shuffle = <T>(values: ReadonlyArray<T>): ReadonlyArray<T> =>
					A.map(
						A.sortBy(
							A.mapWithIndex(
								values,
								(index: number, value: T): TKeyed<T> => ({ value, key: Math.imul(seed ^ index, 2654435761) }),
							),
							(entry: TKeyed<T>): number => entry.key,
						),
						(entry: TKeyed<T>): T => entry.value,
					);
				const first = runEngine({ lines, items, consumedReferences: [], rejectedSignatures: [] });
				const second = runEngine({
					lines: shuffle(lines),
					items: shuffle(items),
					consumedReferences: [],
					rejectedSignatures: [],
				});
				expect(second).toEqual(first);
			}),
			{ numRuns: 150 },
		);
	});
});
