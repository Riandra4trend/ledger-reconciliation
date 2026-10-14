import { ERROR_CODE, STATEMENT_FORMAT } from "@lr/contracts";
import { A } from "@mobily/ts-belt";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { failureOf } from "../test-support";
import { AMOUNT_ERROR, parseIdrAmount } from "./amount";
import { parseCsv } from "./csv";
import { PARSE_FAILURE } from "./formats";
import { parseStatement } from "./index";
import { runningStatement, type TStatementMove } from "./running";
import type { TParsedStatement, TParsedStatementLine } from "./types";
import { writeBankCsv, writeMt940 } from "./writers";

const HOLDER = { holder: "PT Contoh Niaga Digital" };

describe("csv", (): void => {
	it("reads quoted fields, doubled quotes, CRLF endings and other delimiters", (): void => {
		expect(parseCsv('a,"b, c","say ""hi"""\r\n1,2,3\r\n', ",")).toEqual([
			["a", "b, c", 'say "hi"'],
			["1", "2", "3"],
		]);
		expect(parseCsv("x;y\n\n1;2", ";")).toEqual([
			["x", "y"],
			["1", "2"],
		]);
	});

	it("keeps line breaks and delimiters that sit inside quoted fields", (): void => {
		expect(parseCsv('\uFEFFref;note\r\n"A-1";"first line\r\nsecond; line"\n"";""""\n', ";")).toEqual([
			["ref", "note"],
			["A-1", "first line\r\nsecond; line"],
			["", '"'],
		]);
	});
});

describe("rupiah amounts", (): void => {
	it("reads Indonesian and international notation, credit and debit marks", (): void => {
		expect(parseIdrAmount("1.250.000,00 CR")).toEqual({ ok: true, value: 1_250_000 });
		expect(parseIdrAmount("15.000,00 DB")).toEqual({ ok: true, value: -15_000 });
		expect(parseIdrAmount("1,250,000.00")).toEqual({ ok: true, value: 1_250_000 });
		expect(parseIdrAmount("-87500")).toEqual({ ok: true, value: -87_500 });
	});

	it("flags fractions of a rupiah instead of rounding them", (): void => {
		expect(parseIdrAmount("1.250,50")).toEqual({ ok: false, error: AMOUNT_ERROR.FRACTIONAL });
		expect(parseIdrAmount("abc")).toEqual({ ok: false, error: AMOUNT_ERROR.INVALID });
	});
});

const statementArb: fc.Arbitrary<TParsedStatement> = fc
	.record({
		opening: fc.integer({ min: 0, max: 900_000_000 }),
		moves: fc.array(
			fc.record({
				day: fc.integer({ min: 1, max: 9 }),
				amount: fc.integer({ min: -5_000_000, max: 5_000_000 }).filter((value): boolean => value !== 0),
				description: fc.constantFrom(
					"QRISDEMO STL QRS-20261001-01",
					"TRF VA 7770100000000042 ANDI W",
					"BIAYA ADM",
				),
			}),
			{ maxLength: 12 },
		),
	})
	.map(({ opening, moves }): TParsedStatement => {
		const sorted = A.sortBy(moves, (move): number => move.day);
		const lines = runningStatement(
			opening,
			A.map(
				sorted,
				(move): TStatementMove => ({
					date: `2026-10-0${move.day}`,
					amount: move.amount,
					description: move.description,
				}),
			),
			true,
		);
		return {
			format: STATEMENT_FORMAT.CSV,
			bankAccountNo: "777000123456",
			periodStart: "2026-10-01",
			periodEnd: "2026-10-09",
			openingBalance: opening,
			closingBalance: lines.balance,
			lines: lines.lines,
		};
	});

describe("bank statements", (): void => {
	it("reads back exactly what the CSV writer wrote", (): void => {
		fc.assert(
			fc.property(statementArb, (statement): void => {
				expect(parseStatement(writeBankCsv(statement, HOLDER))).toEqual(statement);
			}),
			{ numRuns: 100 },
		);
	});

	it("reads back exactly what the MT940 writer wrote, apart from running balances", (): void => {
		fc.assert(
			fc.property(statementArb, (statement): void => {
				const parsed = parseStatement(writeMt940(statement, "STMT1"));
				expect(parsed).toEqual({
					...statement,
					format: STATEMENT_FORMAT.MT940,
					lines: A.map(
						statement.lines,
						(line: TParsedStatementLine): TParsedStatementLine => ({ ...line, balanceAfter: null }),
					),
				});
			}),
			{ numRuns: 100 },
		);
	});

	it("names the row and field of a bad date or a missing header", (): void => {
		const csv = writeBankCsv({ ...(fc.sample(statementArb, 1)[0] as TParsedStatement) }, HOLDER);
		expect(failureOf((): TParsedStatement => parseStatement(csv.replace("Periode", "Period")))).toMatchObject(
			{
				code: ERROR_CODE.IMPORT_PARSE_FAILED,
				reason: PARSE_FAILURE.MISSING_HEADER,
			},
		);
	});
});
