import { ACCOUNT_CODE, JOURNAL_KIND, type TAccountCode } from "@lr/contracts";
import type { TDatabase } from "@lr/shared/db";
import { createTestDatabase } from "@lr/shared/testing";
import { A } from "@mobily/ts-belt";
import { installChartOfAccounts } from "./chart";
import { LEDGER_MIGRATIONS } from "./db/migrations";
import type { TJournalDraft } from "./types";

export const openLedgerTestDatabase = async (): Promise<TDatabase> => {
	const database = await createTestDatabase(LEDGER_MIGRATIONS);
	await installChartOfAccounts(database.db);
	return database;
};

export type TPostingPair = readonly [TAccountCode, number];

export type TAmountLine = {
	readonly accountCode: TAccountCode;
	readonly amount: number;
};

export const postingPairs = (lines: ReadonlyArray<TAmountLine>): ReadonlyArray<TPostingPair> =>
	A.map(lines, (line: TAmountLine): TPostingPair => [line.accountCode, line.amount]);

const TEST_DESCRIPTION = "Test journal";

export const simpleDraft = (
	idempotencyKey: string,
	amount: number,
	effectiveAt: Date,
	debit: TAccountCode = ACCOUNT_CODE.BANK_OPERATING,
	credit: TAccountCode = ACCOUNT_CODE.SALES,
): TJournalDraft => ({
	kind: JOURNAL_KIND.MANUAL,
	description: TEST_DESCRIPTION,
	idempotencyKey,
	effectiveAt,
	lines: [
		{ accountCode: debit, amount },
		{ accountCode: credit, amount: -amount },
	],
});
