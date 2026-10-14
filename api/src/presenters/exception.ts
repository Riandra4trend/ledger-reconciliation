import {
	daysBetween,
	EXCEPTION_STATUS,
	type TExceptionWire,
	type TProposedPostingWire,
	type TResolutionAction,
	type TResolutionOptionWire,
} from "@lr/contracts";
import type { TPostingDraft } from "@lr/ledger";
import {
	exceptionContext,
	resolutionJournal,
	resolutionOptions,
	type TExceptionRow,
} from "@lr/reconciliation";
import { A } from "@mobily/ts-belt";
import { accountName } from "./journal";

const optionsFor = (row: TExceptionRow, now: Date): ReadonlyArray<TResolutionOptionWire> => {
	if (row.status === EXCEPTION_STATUS.RESOLVED) {
		return [];
	}
	const context = exceptionContext(row);
	return A.map(
		resolutionOptions(context),
		(action: TResolutionAction): TResolutionOptionWire => ({
			action,
			postings: A.map(
				resolutionJournal(context, action, null, now).lines,
				(line: TPostingDraft): TProposedPostingWire => ({
					accountCode: line.accountCode,
					accountName: accountName(line.accountCode),
					amount: line.amount,
				}),
			),
		}),
	);
};

export const exceptionWire = (row: TExceptionRow, asOf: string, now: Date): TExceptionWire => ({
	id: row.id,
	kind: row.kind,
	status: row.status,
	subjectType: row.subjectType,
	subjectId: row.subjectId,
	provider: row.provider,
	amount: row.amount,
	difference: row.difference,
	reference: row.reference,
	detail: row.detail,
	detectedAt: row.detectedAt.toISOString(),
	ageBasisOn: row.ageBasisOn,
	ageDays: Math.max(0, daysBetween(row.ageBasisOn, asOf)),
	assignee: row.assignee,
	resolutionAction: row.resolutionAction,
	resolutionNote: row.resolutionNote,
	resolutionJournalId: row.resolutionJournalId,
	resolvedAt: row.resolvedAt?.toISOString() ?? null,
	resolvedBy: row.resolvedBy,
	options: optionsFor(row, now),
});
