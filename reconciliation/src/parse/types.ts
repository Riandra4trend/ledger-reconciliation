import { ERROR_CODE, type TProvider, type TStatementFormat } from "@lr/contracts";
import { appError, type EAppError } from "@lr/shared";
import { match } from "ts-pattern";
import { AMOUNT_ERROR, parseIdrAmount } from "./amount";
import { PARSE_FAILURE, type TParseFailure } from "./formats";

export type TParsedStatementLine = {
	readonly lineNo: number;
	readonly bookedOn: string;
	readonly amount: number;
	readonly description: string;
	readonly bankReference: string | null;
	readonly balanceAfter: number | null;
};

export type TParsedStatement = {
	readonly format: TStatementFormat;
	readonly bankAccountNo: string;
	readonly periodStart: string;
	readonly periodEnd: string;
	readonly openingBalance: number;
	readonly closingBalance: number;
	readonly lines: ReadonlyArray<TParsedStatementLine>;
};

export type TParsedSettlementLine = {
	readonly lineNo: number;
	readonly providerTxnId: string;
	readonly orderRef: string;
	readonly transactedAt: Date;
	readonly gross: number;
	readonly fee: number;
	readonly net: number;
};

export type TParsedSettlementBatch = {
	readonly batchId: string;
	readonly payoutDate: string;
	readonly lines: ReadonlyArray<TParsedSettlementLine>;
};

export type TParsedSettlement = {
	readonly provider: TProvider;
	readonly batches: ReadonlyArray<TParsedSettlementBatch>;
};

export const parseFailure = (reason: TParseFailure, line: number, field?: string): EAppError =>
	appError(ERROR_CODE.IMPORT_PARSE_FAILED, { reason, line, ...(field === undefined ? {} : { field }) });

export const requireValue = <T>(
	value: T | null | undefined,
	reason: TParseFailure,
	line: number,
	field: string,
): T => {
	if (value === null || value === undefined) {
		throw parseFailure(reason, line, field);
	}
	return value;
};

export const requireAmount = (text: string | undefined, line: number, field: string): number => {
	const parsed = parseIdrAmount(text ?? "");
	if (parsed.ok) {
		return parsed.value;
	}
	throw parseFailure(
		match(parsed.error)
			.with(AMOUNT_ERROR.FRACTIONAL, (): TParseFailure => PARSE_FAILURE.FRACTIONAL_RUPIAH)
			.with(AMOUNT_ERROR.INVALID, (): TParseFailure => PARSE_FAILURE.BAD_AMOUNT)
			.exhaustive(),
		line,
		field,
	);
};
