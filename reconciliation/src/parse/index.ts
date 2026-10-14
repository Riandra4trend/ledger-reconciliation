import { looksLikeMt940, parseMt940 } from "./mt940";
import { parseBankCsv } from "./statement-csv";
import type { TParsedStatement } from "./types";

export const parseStatement = (content: string): TParsedStatement =>
	looksLikeMt940(content) ? parseMt940(content) : parseBankCsv(content);

export * from "./amount";
export * from "./csv";
export * from "./dates";
export * from "./formats";
export * from "./mt940";
export * from "./running";
export * from "./settlement";
export * from "./statement-csv";
export * from "./types";
export * from "./writers";
