import { ERROR_CODE, sumBy, type TErrorCode } from "@lr/contracts";
import { appError } from "@lr/shared";
import { A } from "@mobily/ts-belt";
import { ACCOUNT_CODES } from "./chart";
import type { TJournalDraft, TPostingDraft } from "./types";

type TCheck = {
	readonly code: TErrorCode;
	readonly failed: (draft: TJournalDraft) => boolean;
	readonly details: (draft: TJournalDraft) => Readonly<Record<string, unknown>>;
};

const MIN_LINES = 2;

export const draftTotal = (lines: ReadonlyArray<TPostingDraft>): number =>
	sumBy(lines, (line: TPostingDraft): number => line.amount);

const hasBadAmount = (line: TPostingDraft): boolean =>
	!Number.isSafeInteger(line.amount) || line.amount === 0;

const CHECKS: ReadonlyArray<TCheck> = [
	{
		code: ERROR_CODE.VALIDATION,
		failed: (draft: TJournalDraft): boolean =>
			draft.idempotencyKey.trim().length === 0 ||
			draft.description.trim().length === 0 ||
			Number.isNaN(draft.effectiveAt.getTime()),
		details: (draft: TJournalDraft): Readonly<Record<string, unknown>> => ({
			idempotencyKey: draft.idempotencyKey,
		}),
	},
	{
		code: ERROR_CODE.UNBALANCED_JOURNAL,
		failed: (draft: TJournalDraft): boolean => A.length(draft.lines) < MIN_LINES,
		details: (draft: TJournalDraft): Readonly<Record<string, unknown>> => ({
			lineCount: A.length(draft.lines),
		}),
	},
	{
		code: ERROR_CODE.AMOUNT_OUT_OF_RANGE,
		failed: (draft: TJournalDraft): boolean => A.some(draft.lines, hasBadAmount),
		details: (draft: TJournalDraft): Readonly<Record<string, unknown>> => ({
			lines: A.map(A.filter(draft.lines, hasBadAmount), (line: TPostingDraft): number => line.amount),
		}),
	},
	{
		code: ERROR_CODE.UNKNOWN_ACCOUNT,
		failed: (draft: TJournalDraft): boolean =>
			A.some(draft.lines, (line: TPostingDraft): boolean => !A.includes(ACCOUNT_CODES, line.accountCode)),
		details: (draft: TJournalDraft): Readonly<Record<string, unknown>> => ({
			accounts: A.map(draft.lines, (line: TPostingDraft): string => line.accountCode),
		}),
	},
	{
		code: ERROR_CODE.UNBALANCED_JOURNAL,
		failed: (draft: TJournalDraft): boolean => draftTotal(draft.lines) !== 0,
		details: (draft: TJournalDraft): Readonly<Record<string, unknown>> => ({
			total: draftTotal(draft.lines),
		}),
	},
];

export const assertDraftValid = (draft: TJournalDraft): void => {
	const failed = A.find(CHECKS, (check: TCheck): boolean => check.failed(draft)) ?? null;
	if (failed !== null) {
		throw appError(failed.code, failed.details(draft));
	}
};
