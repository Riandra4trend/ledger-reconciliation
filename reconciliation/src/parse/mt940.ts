import { STATEMENT_FORMAT } from "@lr/contracts";
import { A, G } from "@mobily/ts-belt";
import { parseYymmdd } from "./dates";
import { MT940, PARSE_FAILURE } from "./formats";
import {
	parseFailure,
	requireAmount,
	requireValue,
	type TParsedStatement,
	type TParsedStatementLine,
} from "./types";

type TField = {
	readonly tag: string;
	readonly value: string;
	readonly lineNumber: number;
};

type TIndexedField = {
	readonly field: TField;
	readonly index: number;
};

const TAG_LINE = /^:(\d{2}[A-Z]?):(.*)$/;
const BALANCE = /^([CD])(\d{6})([A-Z]{3})(\d+,\d{0,2})$/;
const STATEMENT_LINE = /^(\d{6})(\d{4})?(R?[CD])([A-Z])?(\d+,\d{0,2})([NF][A-Z0-9]{3})([^/]*)(?:\/\/(.*))?$/;
const NEWLINE = /\r?\n/;
const SPACE = " ";
const END_MARK = "-";

export const looksLikeMt940 = (content: string): boolean => content.includes(`:${MT940.OPENING}:`);

const toFields = (content: string): ReadonlyArray<TField> =>
	A.reduceWithIndex(
		content.split(NEWLINE),
		[] as ReadonlyArray<TField>,
		(fields, raw: string, index: number): ReadonlyArray<TField> => {
			const line = raw.trimEnd();
			const tagged = TAG_LINE.exec(line);
			if (tagged !== null) {
				return A.append(fields, { tag: tagged[1] ?? "", value: tagged[2] ?? "", lineNumber: index + 1 });
			}
			const last = A.last(fields) ?? null;
			return last === null || line.length === 0 || line === END_MARK
				? fields
				: A.append(A.take(fields, A.length(fields) - 1), {
						...last,
						value: `${last.value}${SPACE}${line.trim()}`,
					});
		},
	);

const balanceOf = (
	field: TField | undefined,
	tag: string,
): { readonly date: string; readonly amount: number } => {
	const found = BALANCE.exec(field?.value ?? "");
	const lineNumber = field?.lineNumber ?? 0;
	const sign = found?.[1] === MT940.DEBIT ? -1 : 1;
	return {
		date: requireValue(parseYymmdd(found?.[2] ?? ""), PARSE_FAILURE.BAD_DATE, lineNumber, tag),
		amount: sign * requireAmount(found?.[4], lineNumber, tag),
	};
};

const isDebit = (mark: string): boolean => mark === MT940.DEBIT || mark === MT940.REVERSAL_CREDIT;

const toLine = (field: TField, info: TField | undefined, lineNo: number): TParsedStatementLine => {
	const found = STATEMENT_LINE.exec(field.value);
	if (found === null) {
		throw parseFailure(PARSE_FAILURE.MISSING_FIELD, field.lineNumber, MT940.LINE);
	}
	const amount = requireAmount(found[5], field.lineNumber, MT940.LINE);
	const customerReference = (found[7] ?? "").trim();
	return {
		lineNo,
		bookedOn: requireValue(parseYymmdd(found[1] ?? ""), PARSE_FAILURE.BAD_DATE, field.lineNumber, MT940.LINE),
		amount: isDebit(found[3] ?? "") ? -amount : amount,
		description: info?.value.trim() ?? customerReference,
		bankReference: G.isString(found[8]) && found[8].length > 0 ? found[8] : null,
		balanceAfter: null,
	};
};

export const parseMt940 = (content: string): TParsedStatement => {
	const fields = toFields(content);
	if (A.isEmpty(fields)) {
		throw parseFailure(PARSE_FAILURE.EMPTY, 0);
	}
	const find = (tags: ReadonlyArray<string>): TField | undefined =>
		A.find(fields, (field: TField): boolean => A.includes(tags, field.tag)) ?? undefined;
	const opening = balanceOf(find([MT940.OPENING, MT940.OPENING_INTERIM]), MT940.OPENING);
	const closing = balanceOf(find([MT940.CLOSING, MT940.CLOSING_INTERIM]), MT940.CLOSING);
	const lines = A.filterMap(
		A.mapWithIndex(fields, (index: number, field: TField): TIndexedField => ({ field, index })),
		(entry: TIndexedField): TIndexedField | undefined => (entry.field.tag === MT940.LINE ? entry : undefined),
	);
	return {
		format: STATEMENT_FORMAT.MT940,
		bankAccountNo: requireValue(
			find([MT940.ACCOUNT])?.value.trim(),
			PARSE_FAILURE.MISSING_HEADER,
			1,
			MT940.ACCOUNT,
		),
		periodStart: opening.date,
		periodEnd: closing.date,
		openingBalance: opening.amount,
		closingBalance: closing.amount,
		lines: A.mapWithIndex(lines, (position: number, entry): TParsedStatementLine => {
			const next = fields[entry.index + 1];
			return toLine(entry.field, next?.tag === MT940.INFO ? next : undefined, position + 1);
		}),
	};
};
