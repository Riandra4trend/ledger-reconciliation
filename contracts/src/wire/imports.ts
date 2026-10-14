import type { TProvider } from "../keys/provider";
import type { TStatementFormat } from "../keys/reconciliation";

export type TStatementImportWire = {
	readonly id: number;
	readonly format: TStatementFormat;
	readonly fileName: string;
	readonly bankAccountNo: string;
	readonly periodStart: string;
	readonly periodEnd: string;
	readonly openingBalance: number;
	readonly closingBalance: number;
	readonly lineCount: number;
	readonly importedAt: string;
};

export type TSettlementBatchWire = {
	readonly id: string;
	readonly provider: TProvider;
	readonly payoutDate: string;
	readonly grossTotal: number;
	readonly feeTotal: number;
	readonly netTotal: number;
	readonly lineCount: number;
	readonly journalId: number;
};

export type TImportHistoryWire = {
	readonly statements: ReadonlyArray<TStatementImportWire>;
	readonly batches: ReadonlyArray<TSettlementBatchWire>;
};
