import type { TSourceType } from "@lr/contracts";
import type { TExecutor } from "@lr/shared/db";
import { A, D } from "@mobily/ts-belt";
import { and, asc, eq, inArray } from "drizzle-orm";
import { ledgerJournals, ledgerPostings, type TJournalRow, type TPostingRow } from "./db/schema";
import type { TJournal, TPosting, TStoredJournal } from "./types";

const toPosting = (row: TPostingRow): TPosting => ({
	id: row.id,
	lineNo: row.lineNo,
	accountCode: row.accountCode,
	amount: row.amount,
	memo: row.memo,
});

export const toJournal = (
	row: TJournalRow,
	postings: ReadonlyArray<TPostingRow>,
	reversedByJournalId: number | null,
): TJournal => ({
	id: row.id,
	kind: row.kind,
	description: row.description,
	idempotencyKey: row.idempotencyKey,
	effectiveAt: row.effectiveAt,
	recordedAt: row.recordedAt,
	reversesJournalId: row.reversesJournalId,
	reversedByJournalId,
	source:
		row.sourceType === null || row.sourceId === null ? null : { type: row.sourceType, id: row.sourceId },
	metadata: row.metadata,
	postings: A.map(
		A.sort(postings, (left: TPostingRow, right: TPostingRow): number => left.lineNo - right.lineNo),
		toPosting,
	),
});

const hydrate = async (db: TExecutor, rows: ReadonlyArray<TJournalRow>): Promise<ReadonlyArray<TJournal>> => {
	if (A.isEmpty(rows)) {
		return [];
	}
	const ids = A.map(rows, (row: TJournalRow): number => row.id);
	const postings = await db
		.select()
		.from(ledgerPostings)
		.where(inArray(ledgerPostings.journalId, [...ids]))
		.orderBy(asc(ledgerPostings.journalId), asc(ledgerPostings.lineNo));
	const reversals = await db
		.select({ id: ledgerJournals.id, reverses: ledgerJournals.reversesJournalId })
		.from(ledgerJournals)
		.where(inArray(ledgerJournals.reversesJournalId, [...ids]));
	const byJournal = A.groupBy(postings, (posting: TPostingRow): string => String(posting.journalId));
	return A.map(rows, (row: TJournalRow): TJournal => {
		const reversal = A.find(reversals, (candidate): boolean => candidate.reverses === row.id);
		return toJournal(row, D.get(byJournal, String(row.id)) ?? [], reversal?.id ?? null);
	});
};

export const getJournals = async (
	db: TExecutor,
	ids: ReadonlyArray<number>,
): Promise<ReadonlyArray<TJournal>> =>
	A.isEmpty(ids)
		? []
		: hydrate(
				db,
				await db
					.select()
					.from(ledgerJournals)
					.where(inArray(ledgerJournals.id, [...ids]))
					.orderBy(asc(ledgerJournals.id)),
			);

export const getJournal = async (db: TExecutor, id: number): Promise<TJournal | null> =>
	A.head(await getJournals(db, [id])) ?? null;

export const findJournalByKey = async (
	db: TExecutor,
	idempotencyKey: string,
): Promise<TStoredJournal | null> => {
	const rows = await db
		.select()
		.from(ledgerJournals)
		.where(eq(ledgerJournals.idempotencyKey, idempotencyKey));
	const row = A.head(rows) ?? null;
	if (row === null) {
		return null;
	}
	const [journal] = await hydrate(db, [row]);
	return journal === undefined ? null : { journal, requestHash: row.requestHash };
};

export const journalsBySource = async (
	db: TExecutor,
	sourceType: TSourceType,
	sourceIds: ReadonlyArray<string>,
): Promise<ReadonlyArray<TJournal>> =>
	A.isEmpty(sourceIds)
		? []
		: hydrate(
				db,
				await db
					.select()
					.from(ledgerJournals)
					.where(
						and(eq(ledgerJournals.sourceType, sourceType), inArray(ledgerJournals.sourceId, [...sourceIds])),
					)
					.orderBy(asc(ledgerJournals.id)),
			);
