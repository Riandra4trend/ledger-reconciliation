import type { TAccountCode } from "../keys/ledger";
import type { TProvider } from "../keys/provider";
import type {
	TExceptionKind,
	TExceptionStatus,
	TExceptionSubject,
	TResolutionAction,
} from "../keys/reconciliation";
import type { TPage } from "./api";

export type TProposedPostingWire = {
	readonly accountCode: TAccountCode;
	readonly accountName: string;
	readonly amount: number;
};

export type TResolutionOptionWire = {
	readonly action: TResolutionAction;
	readonly postings: ReadonlyArray<TProposedPostingWire>;
};

export type TExceptionWire = {
	readonly id: number;
	readonly kind: TExceptionKind;
	readonly status: TExceptionStatus;
	readonly subjectType: TExceptionSubject;
	readonly subjectId: string;
	readonly provider: TProvider | null;
	readonly amount: number;
	readonly difference: number;
	readonly reference: string | null;
	readonly detail: Readonly<Record<string, unknown>>;
	readonly detectedAt: string;
	readonly ageBasisOn: string;
	readonly ageDays: number;
	readonly assignee: string | null;
	readonly resolutionAction: TResolutionAction | null;
	readonly resolutionNote: string | null;
	readonly resolutionJournalId: number | null;
	readonly resolvedAt: string | null;
	readonly resolvedBy: string | null;
	readonly options: ReadonlyArray<TResolutionOptionWire>;
};

export type TExceptionPageWire = TPage<TExceptionWire> & {
	readonly countsByKind: Readonly<Record<string, number>>;
	readonly countsByStatus: Readonly<Record<string, number>>;
};

export type TMatchRunWire = {
	readonly proposals: number;
	readonly confirmed: number;
	readonly suggested: number;
	readonly duplicates: number;
	readonly unmatched: number;
	readonly exceptionsOpened: number;
	readonly exceptionsCleared: number;
};

export type TDecisionWire = {
	readonly groupId: number;
	readonly journalId: number | null;
};
