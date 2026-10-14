import { A } from "@mobily/ts-belt";

const QUOTE = '"';
const ESCAPED_QUOTE = '""';
const CARRIAGE_RETURN = "\r";
const LINE_FEED = "\n";
const NOTHING = "";
const BYTE_ORDER_MARK = /^\uFEFF/;
const RESERVED_MARKS = /[\uE000-\uE002]/g;
const QUOTED_FIELD = /"(?:[^"]|"")*"/g;
const RECORD_BREAK = /\r?\n/;
const MIN_QUOTED_LENGTH = 2;

const MARK = {
	CARRIAGE_RETURN: "\uE000",
	LINE_FEED: "\uE001",
	DELIMITER: "\uE002",
} as const;

const shieldQuoted = (text: string, delimiter: string): string =>
	text.replace(QUOTED_FIELD, (quoted: string): string =>
		quoted
			.replaceAll(CARRIAGE_RETURN, MARK.CARRIAGE_RETURN)
			.replaceAll(LINE_FEED, MARK.LINE_FEED)
			.replaceAll(delimiter, MARK.DELIMITER),
	);

const isQuoted = (cell: string): boolean =>
	cell.length >= MIN_QUOTED_LENGTH && cell.startsWith(QUOTE) && cell.endsWith(QUOTE);

const readCell = (cell: string, delimiter: string): string =>
	(isQuoted(cell) ? cell.slice(1, -1).replaceAll(ESCAPED_QUOTE, QUOTE) : cell)
		.replaceAll(MARK.CARRIAGE_RETURN, CARRIAGE_RETURN)
		.replaceAll(MARK.LINE_FEED, LINE_FEED)
		.replaceAll(MARK.DELIMITER, delimiter);

const readRecord = (record: string, delimiter: string): ReadonlyArray<string> =>
	A.map(record.split(delimiter), (cell: string): string => readCell(cell, delimiter));

const isBlank = (row: ReadonlyArray<string>): boolean =>
	A.every(row, (cell: string): boolean => cell.trim().length === 0);

export const parseCsv = (text: string, delimiter: string): ReadonlyArray<ReadonlyArray<string>> => {
	const cleaned = text.replace(BYTE_ORDER_MARK, NOTHING).replace(RESERVED_MARKS, NOTHING);
	const records = shieldQuoted(cleaned, delimiter).split(RECORD_BREAK);
	return A.reject(
		A.map(records, (record: string): ReadonlyArray<string> => readRecord(record, delimiter)),
		isBlank,
	);
};
