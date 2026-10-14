import { ERROR_CODE, type TErrorCode } from "@lr/contracts";
import { appError, type EAppError } from "@lr/shared";
import { PG_ERROR, pgConstraint, pgErrorCode } from "@lr/shared/db";
import { match, P } from "ts-pattern";

const IDEMPOTENCY_CONSTRAINT = "ledger_journals_idempotency_key_unique";
const REVERSED_ONCE_CONSTRAINT = "ledger_journals_reversed_once";

export const FAILURE = {
	IDEMPOTENCY_RACE: "idempotency_race",
	MAPPED: "mapped",
	UNKNOWN: "unknown",
} as const;

export type TPostFailure =
	| { readonly kind: typeof FAILURE.IDEMPOTENCY_RACE }
	| { readonly kind: typeof FAILURE.MAPPED; readonly error: EAppError }
	| { readonly kind: typeof FAILURE.UNKNOWN };

const mapped = (code: TErrorCode, details: unknown, cause: unknown): TPostFailure => ({
	kind: FAILURE.MAPPED,
	error: appError(code, details, cause),
});

export const classifyPostFailure = (error: unknown, details: unknown): TPostFailure =>
	match({ code: pgErrorCode(error), constraint: pgConstraint(error) })
		.with(
			{ code: PG_ERROR.UNIQUE_VIOLATION, constraint: IDEMPOTENCY_CONSTRAINT },
			(): TPostFailure => ({ kind: FAILURE.IDEMPOTENCY_RACE }),
		)
		.with(
			{ code: PG_ERROR.UNIQUE_VIOLATION, constraint: REVERSED_ONCE_CONSTRAINT },
			(): TPostFailure => mapped(ERROR_CODE.ALREADY_REVERSED, details, error),
		)
		.with(
			{ code: PG_ERROR.UNBALANCED_JOURNAL },
			(): TPostFailure => mapped(ERROR_CODE.UNBALANCED_JOURNAL, details, error),
		)
		.with(
			{ code: PG_ERROR.REVERSAL_OF_REVERSAL },
			(): TPostFailure => mapped(ERROR_CODE.REVERSAL_OF_REVERSAL, details, error),
		)
		.with(
			{ code: PG_ERROR.REVERSAL_NOT_MIRRORED },
			(): TPostFailure => mapped(ERROR_CODE.VALIDATION, details, error),
		)
		.with(
			{ code: PG_ERROR.FOREIGN_KEY_VIOLATION },
			(): TPostFailure => mapped(ERROR_CODE.UNKNOWN_ACCOUNT, details, error),
		)
		.with(
			{ code: PG_ERROR.IMMUTABLE_LEDGER },
			(): TPostFailure => mapped(ERROR_CODE.JOURNAL_IMMUTABLE, details, error),
		)
		.with(P._, (): TPostFailure => ({ kind: FAILURE.UNKNOWN }))
		.exhaustive();
