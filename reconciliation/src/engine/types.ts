import type { TItemKind, TMatchTier, TProvider, TReason } from "@lr/contracts";

export type { TReason, TReasonParams } from "@lr/contracts";

export type TEngineLine = {
	readonly id: string;
	readonly bookedOn: string;
	readonly amount: number;
	readonly description: string;
};

export type TEngineItem = {
	readonly id: string;
	readonly kind: TItemKind;
	readonly provider: TProvider;
	readonly references: ReadonlyArray<string>;
	readonly expectedAmount: number;
	readonly grossAmount: number;
	readonly feeAmount: number;
	readonly occurredAt: string;
	readonly expectedOn: string;
	readonly windowEnd: string;
};

export type TProposal = {
	readonly tier: TMatchTier;
	readonly lineIds: ReadonlyArray<string>;
	readonly itemIds: ReadonlyArray<string>;
	readonly confidence: number;
	readonly reasons: ReadonlyArray<TReason>;
	readonly alternatives: ReadonlyArray<ReadonlyArray<string>>;
	readonly lineAmount: number;
	readonly itemsAmount: number;
	readonly difference: number;
	readonly autoConfirm: boolean;
};

export type TDuplicateFinding = {
	readonly lineId: string;
	readonly reference: string;
};

export type TPool = {
	readonly lines: ReadonlyArray<TEngineLine>;
	readonly items: ReadonlyArray<TEngineItem>;
};

export type TTierResult = {
	readonly pool: TPool;
	readonly proposals: ReadonlyArray<TProposal>;
	readonly duplicates: ReadonlyArray<TDuplicateFinding>;
};

export type TEngineResult = {
	readonly proposals: ReadonlyArray<TProposal>;
	readonly duplicates: ReadonlyArray<TDuplicateFinding>;
	readonly unmatchedLineIds: ReadonlyArray<string>;
};

export type TEngineInput = {
	readonly lines: ReadonlyArray<TEngineLine>;
	readonly items: ReadonlyArray<TEngineItem>;
	readonly consumedReferences: ReadonlyArray<string>;
	readonly rejectedSignatures: ReadonlyArray<string>;
};
