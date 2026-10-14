import { ERROR_CODE, type TErrorCode } from "@lr/contracts";

export const API_ERROR_MESSAGE: Readonly<Record<TErrorCode, string>> = {
	[ERROR_CODE.VALIDATION]: "Some fields are missing or invalid.",
	[ERROR_CODE.NOT_FOUND]: "The record does not exist.",
	[ERROR_CODE.UNBALANCED_JOURNAL]: "Debits and credits of the journal do not balance.",
	[ERROR_CODE.JOURNAL_IMMUTABLE]: "Posted journals cannot be changed; post a reversal instead.",
	[ERROR_CODE.IDEMPOTENCY_CONFLICT]: "This idempotency key was already used for a different request.",
	[ERROR_CODE.ALREADY_REVERSED]: "This journal has already been reversed.",
	[ERROR_CODE.REVERSAL_OF_REVERSAL]: "A reversal cannot itself be reversed; post a new journal instead.",
	[ERROR_CODE.UNKNOWN_ACCOUNT]: "The journal refers to an account outside the chart of accounts.",
	[ERROR_CODE.AMOUNT_OUT_OF_RANGE]: "Amounts must be whole rupiah within the supported range.",
	[ERROR_CODE.UNKNOWN_PROVIDER]: "This payment provider is not configured.",
	[ERROR_CODE.SIGNATURE_MISSING]: "The webhook carries no signature.",
	[ERROR_CODE.SIGNATURE_INVALID]: "The webhook signature does not match.",
	[ERROR_CODE.TIMESTAMP_OUT_OF_TOLERANCE]: "The webhook was signed outside the accepted time window.",
	[ERROR_CODE.PAYLOAD_INVALID]: "The webhook body is not a recognised event.",
	[ERROR_CODE.IMPORT_DUPLICATE_FILE]: "This file has already been imported.",
	[ERROR_CODE.IMPORT_PARSE_FAILED]: "The file could not be read in the expected format.",
	[ERROR_CODE.STATEMENT_CHAIN_BROKEN]:
		"The statement does not continue from the previous statement for this account.",
	[ERROR_CODE.STATEMENT_TOTALS_MISMATCH]: "The statement lines do not add up to its balances.",
	[ERROR_CODE.SETTLEMENT_TOTALS_MISMATCH]:
		"A settlement line's gross less fee does not equal its net amount.",
	[ERROR_CODE.SETTLEMENT_BATCH_EXISTS]: "A settlement batch in this file was already imported.",
	[ERROR_CODE.MATCH_CONFLICT]: "One of these items is already part of another match.",
	[ERROR_CODE.MATCH_NOT_SUGGESTED]: "Only a suggested match can be confirmed or rejected.",
	[ERROR_CODE.MATCH_INVALID]: "These items cannot be matched together.",
	[ERROR_CODE.EXCEPTION_ALREADY_RESOLVED]: "This exception is already resolved.",
	[ERROR_CODE.RESOLUTION_NOT_ALLOWED]: "That resolution does not fit this exception.",
	[ERROR_CODE.INTERNAL]: "Something went wrong on our side. Quote the reference when you report it.",
};
