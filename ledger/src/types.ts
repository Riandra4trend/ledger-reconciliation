import type { TAccountCode, TJournalKind, TSourceType } from "@lr/contracts";

export type TPostingDraft = {
	readonly accountCode: TAccountCode;
	readonly amount: number;
	readonly memo?: string;
};

export type TJournalSource = {
	readonly type: TSourceType;
	readonly id: string;
};

export type TJournalDraft = {
	readonly kind: TJournalKind;
	readonly description: string;
	readonly idempotencyKey: string;
	readonly effectiveAt: Date;
	readonly source?: TJournalSource;
	readonly metadata?: Readonly<Record<string, unknown>>;
	readonly lines: ReadonlyArray<TPostingDraft>;
};

export type TPosting = {
	readonly id: number;
	readonly lineNo: number;
	readonly accountCode: TAccountCode;
	readonly amount: number;
	readonly memo: string | null;
};

export type TJournal = {
	readonly id: number;
	readonly kind: TJournalKind;
	readonly description: string;
	readonly idempotencyKey: string;
	readonly effectiveAt: Date;
	readonly recordedAt: Date;
	readonly reversesJournalId: number | null;
	readonly reversedByJournalId: number | null;
	readonly source: TJournalSource | null;
	readonly metadata: Readonly<Record<string, unknown>>;
	readonly postings: ReadonlyArray<TPosting>;
};

export type TStoredJournal = {
	readonly journal: TJournal;
	readonly requestHash: string;
};

export type TPostResult = {
	readonly journal: TJournal;
	readonly replayed: boolean;
};

export type TBalanceQuery = {
	readonly asOf: Date;
	readonly knownAt?: Date;
};

export type TReverseInput = {
	readonly journalId: number;
	readonly reason: string;
	readonly idempotencyKey: string;
	readonly effectiveAt?: Date;
};
