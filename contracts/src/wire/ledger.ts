import type { TAccountCode, TAccountType, TJournalKind, TSourceType } from "../keys/ledger";

export type TPostingWire = {
	readonly lineNo: number;
	readonly accountCode: TAccountCode;
	readonly accountName: string;
	readonly amount: number;
	readonly memo: string | null;
};

export type TJournalSourceWire = {
	readonly type: TSourceType;
	readonly id: string;
};

export type TJournalWire = {
	readonly id: number;
	readonly number: string;
	readonly kind: TJournalKind;
	readonly description: string;
	readonly effectiveAt: string;
	readonly recordedAt: string;
	readonly reversesJournalId: number | null;
	readonly reversedByJournalId: number | null;
	readonly idempotencyKey: string;
	readonly source: TJournalSourceWire | null;
	readonly metadata: Readonly<Record<string, unknown>>;
	readonly postings: ReadonlyArray<TPostingWire>;
};

export type TJournalSummaryWire = {
	readonly id: number;
	readonly number: string;
	readonly kind: TJournalKind;
	readonly description: string;
	readonly effectiveAt: string;
	readonly recordedAt: string;
	readonly total: number;
	readonly accountAmount: number | null;
	readonly sourceType: TSourceType | null;
	readonly sourceId: string | null;
	readonly reversesJournalId: number | null;
};

export type TAccountBalanceWire = {
	readonly code: TAccountCode;
	readonly name: string;
	readonly type: TAccountType;
	readonly balance: number;
	readonly presented: number;
};
