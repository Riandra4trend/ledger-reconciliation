import type { TProvider } from "../keys/provider";
import type {
	TExceptionKind,
	TExceptionStatus,
	TItemKind,
	TLineState,
	TMatchStatus,
	TMatchTier,
} from "../keys/reconciliation";
import type { TReason } from "./reasons";

export type TWorkbenchGroup = {
	readonly id: number;
	readonly tier: TMatchTier;
	readonly status: TMatchStatus;
	readonly confidence: number;
	readonly reasons: ReadonlyArray<TReason>;
	readonly alternatives: ReadonlyArray<ReadonlyArray<string>>;
	readonly statementAmount: number;
	readonly itemsAmount: number;
	readonly difference: number;
	readonly journalId: number | null;
	readonly itemIds: ReadonlyArray<string>;
	readonly lineIds: ReadonlyArray<string>;
};

export type TWorkbenchException = {
	readonly id: number;
	readonly kind: TExceptionKind;
	readonly status: TExceptionStatus;
};

export type TWorkbenchLine = {
	readonly id: string;
	readonly bookedOn: string;
	readonly amount: number;
	readonly description: string;
	readonly bankReference: string | null;
	readonly state: TLineState;
	readonly groupId: number | null;
	readonly exception: TWorkbenchException | null;
};

export type TWorkbenchItem = {
	readonly id: string;
	readonly kind: TItemKind;
	readonly provider: TProvider;
	readonly label: string;
	readonly references: ReadonlyArray<string>;
	readonly expectedAmount: number;
	readonly grossAmount: number;
	readonly feeAmount: number;
	readonly occurredAt: string;
	readonly expectedOn: string;
	readonly windowEnd: string;
	readonly groupId: number | null;
	readonly late: boolean;
};

export type TWorkbenchSummary = {
	readonly lines: number;
	readonly matched: number;
	readonly suggested: number;
	readonly exceptions: number;
	readonly unmatched: number;
	readonly matchedAmount: number;
	readonly openAmount: number;
	readonly openItems: number;
};

export type TWorkbench = {
	readonly from: string;
	readonly to: string;
	readonly lines: ReadonlyArray<TWorkbenchLine>;
	readonly groups: ReadonlyArray<TWorkbenchGroup>;
	readonly items: ReadonlyArray<TWorkbenchItem>;
	readonly summary: TWorkbenchSummary;
};
