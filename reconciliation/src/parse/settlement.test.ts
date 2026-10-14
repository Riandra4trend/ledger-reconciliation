import { PROVIDER } from "@lr/contracts";
import { A } from "@mobily/ts-belt";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { failureOf } from "../test-support";
import { PARSE_FAILURE } from "./formats";
import { parseSettlementCsv } from "./settlement";
import type { TParsedSettlement, TParsedSettlementLine } from "./types";
import { writeSettlementCsv } from "./writers";

const settlementArb = (
	provider: typeof PROVIDER.QRIS | typeof PROVIDER.EWALLET,
): fc.Arbitrary<TParsedSettlement> =>
	fc
		.array(
			fc.record({
				gross: fc.integer({ min: 1_000, max: 9_000_000 }),
				fee: fc.integer({ min: 0, max: 900 }),
				minute: fc.nat(1_400),
			}),
			{
				minLength: 1,
				maxLength: 8,
			},
		)
		.map(
			(rows): TParsedSettlement => ({
				provider,
				batches: [
					{
						batchId: "BATCH-1",
						payoutDate: "2026-10-04",
						lines: A.mapWithIndex(
							rows,
							(index: number, row): TParsedSettlementLine => ({
								lineNo: index + 1,
								providerTxnId: `TX-${index}`,
								orderRef: `INV-20261003-${String(index).padStart(4, "0")}`,
								transactedAt: new Date(Date.parse("2026-10-03T00:00:00+07:00") + row.minute * 60_000),
								gross: row.gross,
								fee: row.fee,
								net: row.gross - row.fee,
							}),
						),
					},
				],
			}),
		);

describe("settlement reports", (): void => {
	it("reads back both provider layouts exactly", (): void => {
		fc.assert(
			fc.property(
				fc.constantFrom(PROVIDER.QRIS, PROVIDER.EWALLET).chain(settlementArb),
				(settlement): void => {
					expect(
						parseSettlementCsv(settlement.provider, writeSettlementCsv(settlement.provider, settlement)),
					).toEqual(settlement);
				},
			),
			{ numRuns: 100 },
		);
	});

	it("refuses a provider that sends no settlement report", (): void => {
		expect(failureOf((): TParsedSettlement => parseSettlementCsv(PROVIDER.VA, "x"))).toMatchObject({
			reason: PARSE_FAILURE.UNSUPPORTED_PROVIDER,
		});
	});
});
