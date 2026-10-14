import { ERROR_CODE, type TErrorCode } from "@lr/contracts";

export class EAppError extends Error {
	readonly code: TErrorCode;
	readonly details: unknown;

	constructor(code: TErrorCode, details?: unknown, cause?: unknown) {
		super(code, { cause });
		this.name = "EAppError";
		this.code = code;
		this.details = details ?? null;
	}
}

export const appError = (code: TErrorCode, details?: unknown, cause?: unknown): EAppError =>
	new EAppError(code, details, cause);

export const isAppError = (error: unknown): error is EAppError => error instanceof EAppError;

export const requireRow = <T>(row: T | undefined): T => {
	if (row === undefined) {
		throw appError(ERROR_CODE.INTERNAL);
	}
	return row;
};
