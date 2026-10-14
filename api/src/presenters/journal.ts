import {
	journalNumber,
	type TAccountCode,
	type TJournalSummaryWire,
	type TJournalWire,
	type TPostingWire,
} from "@lr/contracts";
import { ACCOUNT_NAME, type TJournal, type TJournalSummary, type TPosting } from "@lr/ledger";
import { A } from "@mobily/ts-belt";

export const accountName = (code: TAccountCode): string => ACCOUNT_NAME[code];

export const postingWire = (posting: TPosting): TPostingWire => ({
	lineNo: posting.lineNo,
	accountCode: posting.accountCode,
	accountName: accountName(posting.accountCode),
	amount: posting.amount,
	memo: posting.memo,
});

export const journalWire = (journal: TJournal): TJournalWire => ({
	id: journal.id,
	number: journalNumber(journal.id),
	kind: journal.kind,
	description: journal.description,
	effectiveAt: journal.effectiveAt.toISOString(),
	recordedAt: journal.recordedAt.toISOString(),
	reversesJournalId: journal.reversesJournalId,
	reversedByJournalId: journal.reversedByJournalId,
	idempotencyKey: journal.idempotencyKey,
	source: journal.source,
	metadata: journal.metadata,
	postings: A.map(journal.postings, postingWire),
});

export const journalSummaryWire = (summary: TJournalSummary): TJournalSummaryWire => ({
	id: summary.id,
	number: journalNumber(summary.id),
	kind: summary.kind,
	description: summary.description,
	effectiveAt: summary.effectiveAt.toISOString(),
	recordedAt: summary.recordedAt.toISOString(),
	total: summary.total,
	accountAmount: summary.accountAmount,
	sourceType: summary.sourceType,
	sourceId: summary.sourceId,
	reversesJournalId: summary.reversesJournalId,
});

export const summaryOfJournal = (journal: TJournal): TJournalSummaryWire => ({
	id: journal.id,
	number: journalNumber(journal.id),
	kind: journal.kind,
	description: journal.description,
	effectiveAt: journal.effectiveAt.toISOString(),
	recordedAt: journal.recordedAt.toISOString(),
	total: A.reduce(
		A.filter(journal.postings, (posting: TPosting): boolean => posting.amount > 0),
		0,
		(sum: number, posting: TPosting): number => sum + posting.amount,
	),
	accountAmount: null,
	sourceType: journal.source?.type ?? null,
	sourceId: journal.source?.id ?? null,
	reversesJournalId: journal.reversesJournalId,
});
