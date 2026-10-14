import { A, D, G } from "@mobily/ts-belt";
import { match } from "ts-pattern";

const SECRET_KEY = /(secret|token|password|passwd|authorization|signature|cookie|api[-_]?key|credential)/i;
const PERSONAL_KEY =
	/(payer|customer_name|full_name|phone|email|account_no|account_number|va_number|virtual_account)/i;
const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
const PHONE = /(\+62|62|0)8\d{7,11}/g;
const LONG_DIGITS = /\b\d{10,19}\b/g;
const MAX_DEPTH = 6;
const KEEP = 2;
const MASK_CHAR = "*";

export const REDACTED = "[REDACTED]";

export const maskValue = (value: string): string =>
	value.length <= KEEP * 2
		? MASK_CHAR.repeat(value.length)
		: `${value.slice(0, KEEP)}${MASK_CHAR.repeat(value.length - KEEP * 2)}${value.slice(-KEEP)}`;

export const scrubText = (text: string): string =>
	text.replace(EMAIL, maskValue).replace(PHONE, maskValue).replace(LONG_DIGITS, maskValue);

type TField = {
	readonly key: string;
	readonly value: unknown;
};

const redactValue = (key: string, value: unknown, depth: number): unknown =>
	match<TField, unknown>({ key, value })
		.when(
			(entry: TField): boolean => SECRET_KEY.test(entry.key),
			(): string => REDACTED,
		)
		.when(
			(entry: TField): boolean => PERSONAL_KEY.test(entry.key) && G.isString(entry.value),
			(entry: TField): string => maskValue(String(entry.value)),
		)
		.otherwise((entry: TField): unknown => redactAny(entry.value, depth + 1));

export const redactAny = (value: unknown, depth = 0): unknown =>
	match(value)
		.when(
			(): boolean => depth > MAX_DEPTH,
			(): string => REDACTED,
		)
		.when(G.isString, (text: string): string => scrubText(text))
		.when(
			G.isArray,
			(items: ReadonlyArray<unknown>): ReadonlyArray<unknown> =>
				A.map(items, (item: unknown): unknown => redactAny(item, depth + 1)),
		)
		.when(
			G.isObject,
			(record: Record<string, unknown>): Record<string, unknown> =>
				D.mapWithKey(record, (key: string, entry: unknown): unknown =>
					redactValue(String(key), entry, depth),
				),
		)
		.otherwise((other: unknown): unknown => other);

export const redactFields = (fields: Readonly<Record<string, unknown>>): Record<string, unknown> =>
	D.mapWithKey(fields, (key: string, entry: unknown): unknown => redactValue(String(key), entry, 0));
