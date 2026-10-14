import {
	ACCOUNT_CODE,
	JOURNAL_KIND,
	PROVIDER_PROFILE,
	SOURCE_TYPE,
	STATEMENT_FORMAT,
	type TProvider,
} from "@lr/contracts";
import { installChartOfAccounts, LEDGER_MIGRATIONS, postJournal } from "@lr/ledger";
import { EAppError, silentLogger, type TClock } from "@lr/shared";
import type { TDatabase } from "@lr/shared/db";
import { createTestDatabase } from "@lr/shared/testing";
import { A } from "@mobily/ts-belt";
import { RECONCILIATION_MIGRATIONS } from "./db/migrations";
import type { TReconDeps } from "./deps";
import { runningStatement } from "./parse/running";
import type { TParsedStatement } from "./parse/types";
import { writeBankCsv } from "./parse/writers";

export const openReconTestDatabase = async (): Promise<TDatabase> => {
	const database = await createTestDatabase([...LEDGER_MIGRATIONS, ...RECONCILIATION_MIGRATIONS]);
	await installChartOfAccounts(database.db);
	return database;
};

export const reconDeps = (database: TDatabase, clock: TClock): TReconDeps => ({
	db: database.db,
	clock,
	logger: silentLogger,
});

export type TTestCapture = {
	readonly provider: TProvider;
	readonly txn: string;
	readonly orderRef: string;
	readonly gross: number;
	readonly at: string;
	readonly vaNumber?: string;
	readonly excess?: number;
};

export const postCapture = async (
	database: TDatabase,
	clock: TClock,
	capture: TTestCapture,
): Promise<void> => {
	const excess = capture.excess ?? 0;
	await postJournal(
		database.db,
		{
			kind: JOURNAL_KIND.PAYMENT_CAPTURED,
			description: `Test capture ${capture.orderRef}`,
			idempotencyKey: `capture:${capture.provider}:${capture.txn}`,
			effectiveAt: new Date(capture.at),
			source: { type: SOURCE_TYPE.PAYMENT_CAPTURE, id: `${capture.provider}:${capture.txn}` },
			metadata: {
				provider: capture.provider,
				providerTxnId: capture.txn,
				orderRef: capture.orderRef,
				vaNumber: capture.vaNumber ?? null,
				gross: capture.gross,
				applied: capture.gross - excess,
				excess,
			},
			lines: A.filter(
				[
					{ accountCode: PROVIDER_PROFILE[capture.provider].clearingAccount, amount: capture.gross },
					{ accountCode: ACCOUNT_CODE.SALES, amount: -(capture.gross - excess) },
					{ accountCode: ACCOUNT_CODE.CUSTOMER_DEPOSITS, amount: -excess },
				],
				(line): boolean => line.amount !== 0,
			),
		},
		clock,
	);
};

export type TTestLine = {
	readonly date: string;
	readonly description: string;
	readonly amount: number;
};

export const testStatement = (
	account: string,
	from: string,
	to: string,
	opening: number,
	lines: ReadonlyArray<TTestLine>,
): TParsedStatement => {
	const built = runningStatement(opening, lines, true);
	return {
		format: STATEMENT_FORMAT.CSV,
		bankAccountNo: account,
		periodStart: from,
		periodEnd: to,
		openingBalance: opening,
		closingBalance: built.balance,
		lines: built.lines,
	};
};

export const TEST_HOLDER = { holder: "PT Contoh Niaga Digital" };

export const bankCsv = (
	account: string,
	from: string,
	to: string,
	opening: number,
	lines: ReadonlyArray<TTestLine>,
): string => writeBankCsv(testStatement(account, from, to, opening, lines), TEST_HOLDER);

export const failureOf = (run: () => unknown): unknown => {
	try {
		run();
		return null;
	} catch (error) {
		return error instanceof EAppError ? { code: error.code, ...(error.details as object) } : error;
	}
};
