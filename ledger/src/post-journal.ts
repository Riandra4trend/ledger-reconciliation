import { ERROR_CODE } from "@lr/contracts";
import { appError, canonicalJson, sha256Hex, type TClock } from "@lr/shared";
import type { TExecutor, TTx } from "@lr/shared/db";
import { A } from "@mobily/ts-belt";
import { ledgerJournals, ledgerPostings, type TPostingInsert } from "./db/schema";
import { classifyPostFailure, FAILURE } from "./post-failure";
import { findJournalByKey, toJournal } from "./queries";
import type { TJournal, TJournalDraft, TPostingDraft, TPostResult, TStoredJournal } from "./types";
import { assertDraftValid } from "./validate";

const EMPTY_METADATA: Readonly<Record<string, unknown>> = {};

export const hashDraft = (draft: TJournalDraft, reversesJournalId: number | null): string =>
	sha256Hex(
		canonicalJson({
			kind: draft.kind,
			description: draft.description,
			effectiveAt: draft.effectiveAt,
			source: draft.source ?? null,
			metadata: draft.metadata ?? EMPTY_METADATA,
			lines: draft.lines,
			reversesJournalId,
		}),
	);

const replayOrConflict = (stored: TStoredJournal, requestHash: string): TPostResult => {
	if (stored.requestHash !== requestHash) {
		throw appError(ERROR_CODE.IDEMPOTENCY_CONFLICT, {
			idempotencyKey: stored.journal.idempotencyKey,
			journalId: stored.journal.id,
		});
	}
	return { journal: stored.journal, replayed: true };
};

const insertJournal = async (
	tx: TTx,
	draft: TJournalDraft,
	requestHash: string,
	recordedAt: Date,
	reversesJournalId: number | null,
): Promise<TJournal> => {
	const [row] = await tx
		.insert(ledgerJournals)
		.values({
			kind: draft.kind,
			description: draft.description,
			idempotencyKey: draft.idempotencyKey,
			requestHash,
			effectiveAt: draft.effectiveAt,
			recordedAt,
			reversesJournalId,
			sourceType: draft.source?.type ?? null,
			sourceId: draft.source?.id ?? null,
			metadata: { ...(draft.metadata ?? EMPTY_METADATA) },
		})
		.returning();
	if (row === undefined) {
		throw appError(ERROR_CODE.INTERNAL);
	}
	const postings = await tx
		.insert(ledgerPostings)
		.values([
			...A.mapWithIndex(
				draft.lines,
				(index: number, line: TPostingDraft): TPostingInsert => ({
					journalId: row.id,
					lineNo: index + 1,
					accountCode: line.accountCode,
					amount: line.amount,
					memo: line.memo ?? null,
				}),
			),
		])
		.returning();
	return toJournal(row, postings, null);
};

const translateFailure = async (
	db: TExecutor,
	draft: TJournalDraft,
	requestHash: string,
	error: unknown,
): Promise<TPostResult> => {
	const failure = classifyPostFailure(error, { idempotencyKey: draft.idempotencyKey });
	if (failure.kind === FAILURE.MAPPED) {
		throw failure.error;
	}
	const stored =
		failure.kind === FAILURE.IDEMPOTENCY_RACE ? await findJournalByKey(db, draft.idempotencyKey) : null;
	if (stored === null) {
		throw error;
	}
	return replayOrConflict(stored, requestHash);
};

export const writeJournal = async (
	db: TExecutor,
	draft: TJournalDraft,
	clock: TClock,
	reversesJournalId: number | null,
): Promise<TPostResult> => {
	assertDraftValid(draft);
	const requestHash = hashDraft(draft, reversesJournalId);
	try {
		return await db.transaction(async (tx: TTx): Promise<TPostResult> => {
			const stored = await findJournalByKey(tx, draft.idempotencyKey);
			return stored === null
				? {
						journal: await insertJournal(tx, draft, requestHash, clock.now(), reversesJournalId),
						replayed: false,
					}
				: replayOrConflict(stored, requestHash);
		});
	} catch (error) {
		return translateFailure(db, draft, requestHash, error);
	}
};

export const postJournal = (db: TExecutor, draft: TJournalDraft, clock: TClock): Promise<TPostResult> =>
	writeJournal(db, draft, clock, null);
