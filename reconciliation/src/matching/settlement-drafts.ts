import {
	ACCOUNT_CODE,
	contractFee,
	EXCEPTION_KIND,
	EXCEPTION_SUBJECT,
	PROVIDER_PROFILE,
	type TProvider,
} from "@lr/contracts";
import { tolerance } from "../engine/proposal";
import type { TExceptionDraft } from "../exceptions/drafts";
import type { TCaptureRecord } from "../items/captures";

export type TSettledLine = {
	readonly id: number;
	readonly batchId: string;
	readonly provider: TProvider;
	readonly providerTxnId: string;
	readonly orderRef: string;
	readonly gross: number;
	readonly fee: number;
	readonly payoutDate: string;
};

export type TLineExceptionKind = typeof EXCEPTION_KIND.UNMATCHED | typeof EXCEPTION_KIND.DUPLICATE;

export const FEE_SUFFIX = ":fee";

export const lineDraft = (line: TSettledLine, kind: TLineExceptionKind): TExceptionDraft => ({
	kind,
	subjectType: EXCEPTION_SUBJECT.SETTLEMENT_LINE,
	subjectId: String(line.id),
	provider: line.provider,
	amount: Math.abs(line.gross),
	difference: line.gross,
	reference: line.providerTxnId,
	post: { account: PROVIDER_PROFILE[line.provider].clearingAccount, amount: line.gross },
	ageBasisOn: line.payoutDate,
	detail: { batchId: line.batchId, orderRef: line.orderRef, providerTxnId: line.providerTxnId },
});

const grossDraft = (line: TSettledLine, capture: TCaptureRecord): ReadonlyArray<TExceptionDraft> => {
	const difference = line.gross - capture.gross;
	return difference === 0
		? []
		: [
				{
					kind: EXCEPTION_KIND.AMOUNT_MISMATCH,
					subjectType: EXCEPTION_SUBJECT.SETTLEMENT_LINE,
					subjectId: String(line.id),
					provider: line.provider,
					amount: Math.abs(difference),
					difference,
					reference: line.providerTxnId,
					post: { account: PROVIDER_PROFILE[line.provider].clearingAccount, amount: difference },
					ageBasisOn: line.payoutDate,
					detail: { batchId: line.batchId, settledGross: line.gross, capturedGross: capture.gross },
				},
			];
};

const feeDraft = (line: TSettledLine): ReadonlyArray<TExceptionDraft> => {
	const variance = line.fee - (line.gross > 0 ? contractFee(line.provider, line.gross) : 0);
	return Math.abs(variance) <= tolerance(1)
		? []
		: [
				{
					kind: EXCEPTION_KIND.AMOUNT_MISMATCH,
					subjectType: EXCEPTION_SUBJECT.SETTLEMENT_LINE,
					subjectId: `${line.id}${FEE_SUFFIX}`,
					provider: line.provider,
					amount: Math.abs(variance),
					difference: variance,
					reference: line.providerTxnId,
					post: { account: ACCOUNT_CODE.FEE_VARIANCE, amount: -variance },
					ageBasisOn: line.payoutDate,
					detail: { batchId: line.batchId, chargedFee: line.fee, contractedFee: line.fee - variance },
				},
			];
};

export const mismatchDrafts = (
	line: TSettledLine,
	capture: TCaptureRecord,
): ReadonlyArray<TExceptionDraft> => [...grossDraft(line, capture), ...feeDraft(line)];
