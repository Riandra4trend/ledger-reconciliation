import { STATEMENT_FORMAT } from "@lr/contracts";
import { A } from "@mobily/ts-belt";
import { match } from "ts-pattern";
import { parseCsv } from "./csv";
import { parseDmy } from "./dates";
import { BANK_CSV, PARSE_FAILURE } from "./formats";
import {
	parseFailure,
	requireAmount,
	requireValue,
	type TParsedStatement,
	type TParsedStatementLine,
} from "./types";

type TRow = ReadonlyArray<string>;

type TAccumulator = {
	readonly opening: number | null;
	readonly closing: number | null;
	readonly lines: ReadonlyArray<TParsedStatementLine>;
};

const COLUMN = { DATE: 0, DESCRIPTION: 1, BRANCH: 2, AMOUNT: 3, BALANCE: 4 } as const;
const FIELD = { DATE: "Tanggal", AMOUNT: "Jumlah", BALANCE: "Saldo" } as const;

const cell = (row: TRow, index: number): string => (row[index] ?? "").trim();

const metaValue = (rows: ReadonlyArray<TRow>, key: string): string | null =>
	A.find(rows, (row: TRow): boolean => cell(row, 0) === key)?.[1]?.trim() ?? null;

const readRow = (accumulator: TAccumulator, row: TRow, rowNumber: number): TAccumulator =>
	match(cell(row, COLUMN.DESCRIPTION).toUpperCase())
		.with(
			BANK_CSV.OPENING,
			(): TAccumulator => ({
				...accumulator,
				opening: requireAmount(cell(row, COLUMN.BALANCE), rowNumber, FIELD.BALANCE),
			}),
		)
		.with(
			BANK_CSV.CLOSING,
			(): TAccumulator => ({
				...accumulator,
				closing: requireAmount(cell(row, COLUMN.BALANCE), rowNumber, FIELD.BALANCE),
			}),
		)
		.otherwise(
			(): TAccumulator => ({
				...accumulator,
				lines: A.append(accumulator.lines, {
					lineNo: A.length(accumulator.lines) + 1,
					bookedOn: requireValue(
						parseDmy(cell(row, COLUMN.DATE)),
						PARSE_FAILURE.BAD_DATE,
						rowNumber,
						FIELD.DATE,
					),
					amount: requireAmount(cell(row, COLUMN.AMOUNT), rowNumber, FIELD.AMOUNT),
					description: cell(row, COLUMN.DESCRIPTION),
					bankReference: cell(row, COLUMN.BRANCH).length === 0 ? null : cell(row, COLUMN.BRANCH),
					balanceAfter:
						cell(row, COLUMN.BALANCE).length === 0
							? null
							: requireAmount(cell(row, COLUMN.BALANCE), rowNumber, FIELD.BALANCE),
				}),
			}),
		);

export const parseBankCsv = (content: string): TParsedStatement => {
	const rows = parseCsv(content, BANK_CSV.DELIMITER);
	if (A.isEmpty(rows)) {
		throw parseFailure(PARSE_FAILURE.EMPTY, 0);
	}
	const account = requireValue(
		metaValue(rows, BANK_CSV.ACCOUNT),
		PARSE_FAILURE.MISSING_HEADER,
		1,
		BANK_CSV.ACCOUNT,
	);
	const period = requireValue(
		metaValue(rows, BANK_CSV.PERIOD),
		PARSE_FAILURE.MISSING_HEADER,
		1,
		BANK_CSV.PERIOD,
	);
	const [startText, endText] = period.split(BANK_CSV.PERIOD_SEPARATOR);
	const headerIndex = A.getIndexBy(rows, (row: TRow): boolean => cell(row, 0) === BANK_CSV.TABLE_START) ?? -1;
	if (headerIndex < 0) {
		throw parseFailure(PARSE_FAILURE.MISSING_HEADER, 0, BANK_CSV.TABLE_START);
	}
	const body = A.drop(rows, headerIndex + 1);
	const parsed = A.reduceWithIndex(
		body,
		{ opening: null, closing: null, lines: [] } as TAccumulator,
		(accumulator: TAccumulator, row: TRow, index: number): TAccumulator =>
			readRow(accumulator, row, headerIndex + index + 2),
	);
	return {
		format: STATEMENT_FORMAT.CSV,
		bankAccountNo: account.replaceAll(" ", ""),
		periodStart: requireValue(parseDmy(startText ?? ""), PARSE_FAILURE.BAD_DATE, 1, BANK_CSV.PERIOD),
		periodEnd: requireValue(parseDmy(endText ?? ""), PARSE_FAILURE.BAD_DATE, 1, BANK_CSV.PERIOD),
		openingBalance: requireValue(parsed.opening, PARSE_FAILURE.MISSING_BALANCE, 0, BANK_CSV.OPENING),
		closingBalance: requireValue(parsed.closing, PARSE_FAILURE.MISSING_BALANCE, 0, BANK_CSV.CLOSING),
		lines: parsed.lines,
	};
};
