import type { TAccountCode } from "../keys/ledger";
import type { TChannel, TProvider } from "../keys/provider";
import type { TAgeingBucket, TExceptionKind } from "../keys/reconciliation";

export type TCashPositionDay = {
	readonly date: string;
	readonly bankLedger: number;
	readonly bankStatement: number | null;
	readonly unreconciled: number | null;
	readonly inTransit: number;
	readonly clearing: Readonly<Record<TProvider, number>>;
	readonly owedByProviders: number;
	readonly total: number;
};

export type TCashPosition = {
	readonly from: string;
	readonly to: string;
	readonly knownAt: string | null;
	readonly days: ReadonlyArray<TCashPositionDay>;
};

export type TFeeRow = {
	readonly provider: TProvider;
	readonly channel: TChannel;
	readonly feeAccount: TAccountCode;
	readonly clearingAccount: TAccountCode;
	readonly captures: number;
	readonly capturedGross: number;
	readonly settledGross: number;
	readonly feesBooked: number;
	readonly feesCharged: number;
	readonly contractedFees: number;
	readonly variance: number;
	readonly effectiveBasisPoints: number;
	readonly contractBasisPoints: number;
	readonly contractFlat: number;
};

export type TFeeTotals = {
	readonly captures: number;
	readonly capturedGross: number;
	readonly settledGross: number;
	readonly feesBooked: number;
	readonly feesCharged: number;
	readonly contractedFees: number;
	readonly variance: number;
	readonly effectiveBasisPoints: number;
};

export type TFeeAnalysis = {
	readonly from: string;
	readonly to: string;
	readonly rows: ReadonlyArray<TFeeRow>;
	readonly totals: TFeeTotals;
};

export const AGEING_GROUP = {
	LEDGER_ITEMS: "ledger_items",
	BANK_LINES: "bank_lines",
	EXCEPTIONS: "exceptions",
} as const;
export type TAgeingGroup = (typeof AGEING_GROUP)[keyof typeof AGEING_GROUP];

export type TAgeingCell = {
	readonly bucket: TAgeingBucket;
	readonly count: number;
	readonly amount: number;
};

export type TAgeingRow = {
	readonly group: TAgeingGroup;
	readonly provider: TProvider | null;
	readonly kind: TExceptionKind | null;
	readonly cells: ReadonlyArray<TAgeingCell>;
	readonly count: number;
	readonly amount: number;
};

export type TAgeing = {
	readonly asOf: string;
	readonly rows: ReadonlyArray<TAgeingRow>;
};
