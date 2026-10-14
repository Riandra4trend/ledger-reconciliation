import {
	ACCOUNT_CODE,
	EXCEPTION_KIND,
	EXCEPTION_SUBJECT,
	JOURNAL_KIND,
	PROVIDER_PROFILE,
	RESOLUTION_ACTION,
	SOURCE_TYPE,
	type TAccountCode,
	type TExceptionKind,
	type TExceptionSubject,
	type TProvider,
	type TResolutionAction,
} from "@lr/contracts";
import type { TJournalDraft } from "@lr/ledger";
import { match } from "ts-pattern";
import { RECON_MESSAGE } from "../messages";

export type TPostingNeed = {
	readonly account: TAccountCode;
	readonly amount: number;
};

export type TExceptionContext = {
	readonly id: number;
	readonly kind: TExceptionKind;
	readonly subjectType: TExceptionSubject;
	readonly provider: TProvider | null;
	readonly post: TPostingNeed;
};

const SIGN = { POSITIVE: "positive", NEGATIVE: "negative" } as const;
const RESOLVE_KEY = (id: number): string => `exception:${id}:resolve`;

export const resolutionOptions = (context: TExceptionContext): ReadonlyArray<TResolutionAction> =>
	match({
		kind: context.kind,
		subject: context.subjectType,
		sign: context.post.amount > 0 ? SIGN.POSITIVE : SIGN.NEGATIVE,
	})
		.with(
			{ subject: EXCEPTION_SUBJECT.STATEMENT_LINE, sign: SIGN.POSITIVE },
			(): ReadonlyArray<TResolutionAction> => [
				RESOLUTION_ACTION.RECORD_UNIDENTIFIED_RECEIPT,
				RESOLUTION_ACTION.RETURN_TO_PROVIDER,
			],
		)
		.with(
			{ subject: EXCEPTION_SUBJECT.STATEMENT_LINE, sign: SIGN.NEGATIVE },
			(): ReadonlyArray<TResolutionAction> => [
				RESOLUTION_ACTION.RECORD_BANK_CHARGE,
				RESOLUTION_ACTION.CLAIM_FROM_PROVIDER,
			],
		)
		.with(
			{ kind: EXCEPTION_KIND.UNMATCHED, subject: EXCEPTION_SUBJECT.SETTLEMENT_LINE },
			(): ReadonlyArray<TResolutionAction> => [RESOLUTION_ACTION.RECORD_MISSING_CAPTURE],
		)
		.with(
			{ kind: EXCEPTION_KIND.DUPLICATE, subject: EXCEPTION_SUBJECT.SETTLEMENT_LINE },
			(): ReadonlyArray<TResolutionAction> => [RESOLUTION_ACTION.RETURN_TO_PROVIDER],
		)
		.with(
			{ kind: EXCEPTION_KIND.DUPLICATE, subject: EXCEPTION_SUBJECT.CAPTURE },
			(): ReadonlyArray<TResolutionAction> => [RESOLUTION_ACTION.REFUND_CUSTOMER],
		)
		.with(
			{ sign: SIGN.NEGATIVE },
			(): ReadonlyArray<TResolutionAction> => [
				RESOLUTION_ACTION.ACCEPT_AS_FEE,
				RESOLUTION_ACTION.CLAIM_FROM_PROVIDER,
				RESOLUTION_ACTION.WRITE_OFF,
			],
		)
		.with(
			{ sign: SIGN.POSITIVE },
			(): ReadonlyArray<TResolutionAction> => [
				RESOLUTION_ACTION.RECORD_UNIDENTIFIED_RECEIPT,
				RESOLUTION_ACTION.ACCEPT_AS_FEE,
			],
		)
		.exhaustive();

export const counterAccount = (action: TResolutionAction, provider: TProvider | null): TAccountCode =>
	match(action)
		.with(RESOLUTION_ACTION.RECORD_UNIDENTIFIED_RECEIPT, (): TAccountCode => ACCOUNT_CODE.SUSPENSE_RECEIPTS)
		.with(RESOLUTION_ACTION.RECORD_BANK_CHARGE, (): TAccountCode => ACCOUNT_CODE.BANK_CHARGES)
		.with(RESOLUTION_ACTION.RECORD_MISSING_CAPTURE, (): TAccountCode => ACCOUNT_CODE.SALES)
		.with(
			RESOLUTION_ACTION.ACCEPT_AS_FEE,
			(): TAccountCode =>
				provider === null ? ACCOUNT_CODE.BANK_CHARGES : PROVIDER_PROFILE[provider].feeAccount,
		)
		.with(RESOLUTION_ACTION.CLAIM_FROM_PROVIDER, (): TAccountCode => ACCOUNT_CODE.PROVIDER_CLAIMS)
		.with(RESOLUTION_ACTION.REFUND_CUSTOMER, (): TAccountCode => ACCOUNT_CODE.REFUNDS_PAYABLE)
		.with(RESOLUTION_ACTION.RETURN_TO_PROVIDER, (): TAccountCode => ACCOUNT_CODE.REFUNDS_PAYABLE)
		.with(RESOLUTION_ACTION.WRITE_OFF, (): TAccountCode => ACCOUNT_CODE.WRITE_OFFS)
		.with(RESOLUTION_ACTION.MATCHED, (): TAccountCode => ACCOUNT_CODE.SUSPENSE_RECEIPTS)
		.exhaustive();

export const resolutionJournal = (
	context: TExceptionContext,
	action: TResolutionAction,
	note: string | null,
	effectiveAt: Date,
): TJournalDraft => ({
	kind: JOURNAL_KIND.EXCEPTION_RESOLUTION,
	description: RECON_MESSAGE.RESOLUTION(context.id, context.kind, action),
	idempotencyKey: RESOLVE_KEY(context.id),
	effectiveAt,
	source: { type: SOURCE_TYPE.EXCEPTION, id: String(context.id) },
	metadata: { exceptionId: context.id, kind: context.kind, action, note },
	lines: [
		{ accountCode: context.post.account, amount: context.post.amount },
		{ accountCode: counterAccount(action, context.provider), amount: -context.post.amount },
	],
});
