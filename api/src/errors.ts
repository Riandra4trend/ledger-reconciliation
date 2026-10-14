import { ERROR_CODE, type TApiErrorBody, type TErrorCode, type TValidationIssueWire } from "@lr/contracts";
import { appError, isAppError } from "@lr/shared";
import { A } from "@mobily/ts-belt";
import type { ContentfulStatusCode } from "hono/utils/http-status";
import type { z } from "zod";
import { API_ERROR_MESSAGE } from "./messages";

const STATUS = {
	BAD_REQUEST: 400,
	UNAUTHORIZED: 401,
	NOT_FOUND: 404,
	CONFLICT: 409,
	UNPROCESSABLE: 422,
	INTERNAL: 500,
} as const;

export const ERROR_STATUS: Readonly<Record<TErrorCode, ContentfulStatusCode>> = {
	[ERROR_CODE.VALIDATION]: STATUS.UNPROCESSABLE,
	[ERROR_CODE.NOT_FOUND]: STATUS.NOT_FOUND,
	[ERROR_CODE.UNBALANCED_JOURNAL]: STATUS.UNPROCESSABLE,
	[ERROR_CODE.JOURNAL_IMMUTABLE]: STATUS.CONFLICT,
	[ERROR_CODE.IDEMPOTENCY_CONFLICT]: STATUS.CONFLICT,
	[ERROR_CODE.ALREADY_REVERSED]: STATUS.CONFLICT,
	[ERROR_CODE.REVERSAL_OF_REVERSAL]: STATUS.CONFLICT,
	[ERROR_CODE.UNKNOWN_ACCOUNT]: STATUS.UNPROCESSABLE,
	[ERROR_CODE.AMOUNT_OUT_OF_RANGE]: STATUS.UNPROCESSABLE,
	[ERROR_CODE.UNKNOWN_PROVIDER]: STATUS.NOT_FOUND,
	[ERROR_CODE.SIGNATURE_MISSING]: STATUS.UNAUTHORIZED,
	[ERROR_CODE.SIGNATURE_INVALID]: STATUS.UNAUTHORIZED,
	[ERROR_CODE.TIMESTAMP_OUT_OF_TOLERANCE]: STATUS.UNAUTHORIZED,
	[ERROR_CODE.PAYLOAD_INVALID]: STATUS.BAD_REQUEST,
	[ERROR_CODE.IMPORT_DUPLICATE_FILE]: STATUS.CONFLICT,
	[ERROR_CODE.IMPORT_PARSE_FAILED]: STATUS.UNPROCESSABLE,
	[ERROR_CODE.STATEMENT_CHAIN_BROKEN]: STATUS.UNPROCESSABLE,
	[ERROR_CODE.STATEMENT_TOTALS_MISMATCH]: STATUS.UNPROCESSABLE,
	[ERROR_CODE.SETTLEMENT_TOTALS_MISMATCH]: STATUS.UNPROCESSABLE,
	[ERROR_CODE.SETTLEMENT_BATCH_EXISTS]: STATUS.CONFLICT,
	[ERROR_CODE.MATCH_CONFLICT]: STATUS.CONFLICT,
	[ERROR_CODE.MATCH_NOT_SUGGESTED]: STATUS.CONFLICT,
	[ERROR_CODE.MATCH_INVALID]: STATUS.UNPROCESSABLE,
	[ERROR_CODE.EXCEPTION_ALREADY_RESOLVED]: STATUS.CONFLICT,
	[ERROR_CODE.RESOLUTION_NOT_ALLOWED]: STATUS.UNPROCESSABLE,
	[ERROR_CODE.INTERNAL]: STATUS.INTERNAL,
};

export type TErrorResponse = {
	readonly status: ContentfulStatusCode;
	readonly body: TApiErrorBody;
};

const DOT = ".";

export const toErrorResponse = (error: unknown, requestId: string): TErrorResponse => {
	const code = isAppError(error) ? error.code : ERROR_CODE.INTERNAL;
	return {
		status: ERROR_STATUS[code],
		body: {
			error: {
				code,
				message: API_ERROR_MESSAGE[code],
				details: isAppError(error) && code !== ERROR_CODE.INTERNAL ? error.details : null,
				request_id: requestId,
			},
		},
	};
};

export const notFoundResponse = (requestId: string): TErrorResponse =>
	toErrorResponse(appError(ERROR_CODE.NOT_FOUND), requestId);

export const parseWith = <T>(schema: z.ZodType<T>, input: unknown): T => {
	const result = schema.safeParse(input);
	if (!result.success) {
		throw appError(
			ERROR_CODE.VALIDATION,
			A.map(
				result.error.issues,
				(issue: z.core.$ZodIssue): TValidationIssueWire => ({
					loc: A.join(A.map(issue.path, String), DOT),
					msg: issue.message,
				}),
			),
		);
	}
	return result.data;
};
