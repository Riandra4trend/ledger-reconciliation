import { A, G } from "@mobily/ts-belt";

export const PG_ERROR = {
	UNIQUE_VIOLATION: "23505",
	FOREIGN_KEY_VIOLATION: "23503",
	CHECK_VIOLATION: "23514",
	UNBALANCED_JOURNAL: "LR001",
	IMMUTABLE_LEDGER: "LR002",
	REVERSAL_OF_REVERSAL: "LR003",
	REVERSAL_NOT_MIRRORED: "LR004",
} as const;
export type TPgError = (typeof PG_ERROR)[keyof typeof PG_ERROR];

type TPgLike = {
	readonly code?: unknown;
	readonly constraint?: unknown;
	readonly cause?: unknown;
};

const SQLSTATE_LENGTH = 5;

const ownCode = (error: unknown): string | undefined => {
	const code = (error as TPgLike | null)?.code;
	return G.isString(code) && code.length === SQLSTATE_LENGTH ? code : undefined;
};

export const pgErrorCode = (error: unknown): string | undefined =>
	ownCode(error) ?? ownCode((error as TPgLike | null)?.cause);

export const pgConstraint = (error: unknown): string | undefined => {
	const direct = (error as TPgLike | null)?.constraint;
	const nested = ((error as TPgLike | null)?.cause as TPgLike | undefined)?.constraint;
	return A.find([direct, nested], G.isString) as string | undefined;
};

export const isPgError = (error: unknown, code: TPgError): boolean => pgErrorCode(error) === code;
