import { addDays, STATEMENT_FORMAT } from "@lr/contracts";
import { writeBankCsv, writeMt940, writeSettlementCsv } from "@lr/reconciliation";
import { A } from "@mobily/ts-belt";
import { SCENARIO } from "./config";
import { COMPANY } from "./people";
import type { TPlannedPayment } from "./plan-types";
import { settlementFiles, type TSettlementFile } from "./settlements";
import { bankMoves, statementFor } from "./statement";

export type TTextFile = {
	readonly fileName: string;
	readonly content: string;
};

export type TStatementFiles = {
	readonly first: TTextFile;
	readonly second: TTextFile;
};

const HOLDER = { holder: COMPANY.MERCHANT };
const STATEMENT_REFERENCE = "STMT20261012";
const FILE = {
	CSV: "bank-demo-statement-2026-10-01-to-2026-10-07.csv",
	MT940: "bank-demo-statement-2026-10-08-to-2026-10-12.sta",
} as const;

export const statementFiles = (plans: ReadonlyArray<TPlannedPayment>): TStatementFiles => {
	const moves = bankMoves(plans);
	const first = statementFor(moves, SCENARIO.FIRST_DAY, SCENARIO.STATEMENT_SPLIT, SCENARIO.OPENING_BALANCE);
	const second = statementFor(
		moves,
		addDays(SCENARIO.STATEMENT_SPLIT, 1),
		SCENARIO.STATEMENT_END,
		first.closingBalance,
		STATEMENT_FORMAT.MT940,
	);
	return {
		first: { fileName: FILE.CSV, content: writeBankCsv(first, HOLDER) },
		second: { fileName: FILE.MT940, content: writeMt940(second, STATEMENT_REFERENCE) },
	};
};

export const settlementText = (file: TSettlementFile): TTextFile => ({
	fileName: file.fileName,
	content: writeSettlementCsv(file.provider, file.settlement),
});

export const sampleFiles = (plans: ReadonlyArray<TPlannedPayment>): ReadonlyArray<TTextFile> => {
	const statements = statementFiles(plans);
	return [statements.first, statements.second, ...A.map(settlementFiles(plans), settlementText)];
};
