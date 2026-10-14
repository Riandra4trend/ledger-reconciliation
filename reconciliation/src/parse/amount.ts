import { A } from "@mobily/ts-belt";

const AMOUNT_PATTERN = /^(-)?\s*(\d[\d.,]*)\s*(CR|DB|C|D)?$/i;
const DECIMAL_TAIL = /[.,](\d{2})$/;
const GROUPING = /[.,]/g;
const DIGITS_ONLY = /^\d+$/;
const WHITESPACE = /\s+/g;
const SPACE = " ";
const WHOLE = "00";
const DECIMAL_TAIL_LENGTH = 3;
const DEBIT_MARKS: ReadonlyArray<string> = ["DB", "D"];

export const AMOUNT_ERROR = {
	INVALID: "invalid_amount",
	FRACTIONAL: "fractional_rupiah",
} as const;
export type TAmountError = (typeof AMOUNT_ERROR)[keyof typeof AMOUNT_ERROR];

export type TAmountParse =
	| { readonly ok: true; readonly value: number }
	| { readonly ok: false; readonly error: TAmountError };

const invalid: TAmountParse = { ok: false, error: AMOUNT_ERROR.INVALID };

export const parseIdrAmount = (text: string): TAmountParse => {
	const found = AMOUNT_PATTERN.exec(text.trim().replace(WHITESPACE, SPACE));
	const digits = found?.[2];
	if (found === null || digits === undefined) {
		return invalid;
	}
	const tail = DECIMAL_TAIL.exec(digits);
	if (tail !== null && tail[1] !== WHOLE) {
		return { ok: false, error: AMOUNT_ERROR.FRACTIONAL };
	}
	const integerPart = (tail === null ? digits : digits.slice(0, -DECIMAL_TAIL_LENGTH)).replace(GROUPING, "");
	const value = Number(integerPart);
	if (!DIGITS_ONLY.test(integerPart) || !Number.isSafeInteger(value)) {
		return invalid;
	}
	const negative = found[1] !== undefined || A.includes(DEBIT_MARKS, (found[3] ?? "").toUpperCase());
	return { ok: true, value: negative ? -value : value };
};

export const formatIdrPlain = (value: number): string => {
	const grouped = Math.abs(value)
		.toString()
		.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
	return `${grouped},${WHOLE}`;
};

const MINUS = "-";

export const formatIdrBalance = (value: number): string =>
	`${value < 0 ? MINUS : ""}${formatIdrPlain(value)}`;
