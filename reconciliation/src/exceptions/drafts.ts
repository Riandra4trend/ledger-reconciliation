import {
	ACCOUNT_CODE,
	EXCEPTION_KIND,
	EXCEPTION_SUBJECT,
	ITEM_KIND,
	PROVIDER_PROFILE,
	type TAccountCode,
	type TExceptionKind,
	type TExceptionSubject,
	type TProvider,
	toWibDate,
} from "@lr/contracts";
import { A } from "@mobily/ts-belt";
import type { TStatementLineRow } from "../db/schema";
import { detectProvider, extractReferences } from "../engine/references";
import type { TDuplicateFinding, TEngineItem } from "../engine/types";
import { captureItemId, type TCaptureRecord } from "../items/captures";
import type { TPostingNeed } from "./resolution";

export type TExceptionDraft = {
	readonly kind: TExceptionKind;
	readonly subjectType: TExceptionSubject;
	readonly subjectId: string;
	readonly provider: TProvider | null;
	readonly amount: number;
	readonly difference: number;
	readonly reference: string | null;
	readonly post: TPostingNeed;
	readonly ageBasisOn: string;
	readonly detail: Readonly<Record<string, unknown>>;
};

export const exceptionKey = (kind: string, subjectType: string, subjectId: string): string =>
	`${kind}|${subjectType}|${subjectId}`;

export const draftKey = (draft: TExceptionDraft): string =>
	exceptionKey(draft.kind, draft.subjectType, draft.subjectId);

export const lineDraft = (
	kind: TExceptionKind,
	line: TStatementLineRow,
	reference: string | null,
): TExceptionDraft => ({
	kind,
	subjectType: EXCEPTION_SUBJECT.STATEMENT_LINE,
	subjectId: String(line.id),
	provider: detectProvider(line.description),
	amount: Math.abs(line.amount),
	difference: line.amount,
	reference: reference ?? A.head(extractReferences(line.description)) ?? null,
	post: { account: ACCOUNT_CODE.BANK_OPERATING, amount: line.amount },
	ageBasisOn: line.bookedOn,
	detail: { description: line.description, bookedOn: line.bookedOn },
});

export const duplicateLineDrafts = (
	lines: ReadonlyArray<TStatementLineRow>,
	duplicates: ReadonlyArray<TDuplicateFinding>,
): ReadonlyArray<TExceptionDraft> =>
	A.filterMap(duplicates, (finding: TDuplicateFinding): TExceptionDraft | undefined => {
		const line = A.find(lines, (row: TStatementLineRow): boolean => String(row.id) === finding.lineId);
		return line === undefined || line === null
			? undefined
			: lineDraft(EXCEPTION_KIND.DUPLICATE, line, finding.reference);
	});

export const residualAccount = (items: ReadonlyArray<TEngineItem>): TAccountCode => {
	const first = A.head(items);
	return first === undefined || first === null || first.kind === ITEM_KIND.SETTLEMENT_BATCH
		? ACCOUNT_CODE.CASH_IN_TRANSIT
		: PROVIDER_PROFILE[first.provider].clearingAccount;
};

export const lateDraft = (item: TEngineItem): TExceptionDraft => {
	const batch = item.kind === ITEM_KIND.SETTLEMENT_BATCH;
	return {
		kind: EXCEPTION_KIND.LATE,
		subjectType: batch ? EXCEPTION_SUBJECT.SETTLEMENT_BATCH : EXCEPTION_SUBJECT.CAPTURE,
		subjectId: item.id,
		provider: item.provider,
		amount: Math.abs(batch ? item.expectedAmount : item.grossAmount),
		difference: 0,
		reference: A.head(item.references) ?? null,
		post: batch
			? { account: ACCOUNT_CODE.CASH_IN_TRANSIT, amount: -item.expectedAmount }
			: { account: PROVIDER_PROFILE[item.provider].clearingAccount, amount: -item.grossAmount },
		ageBasisOn: item.expectedOn,
		detail: { expectedOn: item.expectedOn, windowEnd: item.windowEnd, expectedAmount: item.expectedAmount },
	};
};

export const duplicatePaymentDraft = (record: TCaptureRecord): TExceptionDraft => ({
	kind: EXCEPTION_KIND.DUPLICATE,
	subjectType: EXCEPTION_SUBJECT.CAPTURE,
	subjectId: captureItemId(record),
	provider: record.provider,
	amount: record.excess,
	difference: record.excess,
	reference: record.orderRef,
	post: { account: ACCOUNT_CODE.CUSTOMER_DEPOSITS, amount: record.excess },
	ageBasisOn: toWibDate(record.occurredAt),
	detail: { orderRef: record.orderRef, providerTxnId: record.providerTxnId, gross: record.gross },
});
