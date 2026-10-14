import { ERROR_CODE, JOURNAL_KIND, journalNumber, SOURCE_TYPE } from "@lr/contracts";
import { appError, type TClock } from "@lr/shared";
import type { TExecutor } from "@lr/shared/db";
import { A } from "@mobily/ts-belt";
import { LEDGER_MESSAGE } from "./messages";
import { writeJournal } from "./post-journal";
import { findJournalByKey, getJournal } from "./queries";
import type { TJournal, TJournalDraft, TPosting, TPostingDraft, TPostResult, TReverseInput } from "./types";

const REASON_KEY = "reason";

export const reversalDraft = (original: TJournal, input: TReverseInput, clock: TClock): TJournalDraft => ({
	kind: JOURNAL_KIND.REVERSAL,
	description: LEDGER_MESSAGE.REVERSAL_OF(journalNumber(original.id), input.reason),
	idempotencyKey: input.idempotencyKey,
	effectiveAt: input.effectiveAt ?? clock.now(),
	source: { type: SOURCE_TYPE.JOURNAL, id: String(original.id) },
	metadata: { [REASON_KEY]: input.reason },
	lines: A.map(
		original.postings,
		(posting: TPosting): TPostingDraft => ({
			accountCode: posting.accountCode,
			amount: -posting.amount,
			...(posting.memo === null ? {} : { memo: posting.memo }),
		}),
	),
});

export const reverseJournal = async (
	db: TExecutor,
	input: TReverseInput,
	clock: TClock,
): Promise<TPostResult> => {
	const original = await getJournal(db, input.journalId);
	if (original === null) {
		throw appError(ERROR_CODE.NOT_FOUND, { journalId: input.journalId });
	}
	if (original.reversesJournalId !== null) {
		throw appError(ERROR_CODE.REVERSAL_OF_REVERSAL, { journalId: original.id });
	}
	const replay = await findJournalByKey(db, input.idempotencyKey);
	if (replay !== null && replay.journal.reversesJournalId === original.id) {
		return { journal: replay.journal, replayed: true };
	}
	if (original.reversedByJournalId !== null) {
		throw appError(ERROR_CODE.ALREADY_REVERSED, {
			journalId: original.id,
			reversedByJournalId: original.reversedByJournalId,
		});
	}
	return writeJournal(db, reversalDraft(original, input, clock), clock, original.id);
};
