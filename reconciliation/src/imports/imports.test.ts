import { ACCOUNT_CODE, ERROR_CODE, EXCEPTION_KIND, PROVIDER, type TExceptionKind } from "@lr/contracts";
import { getJournal } from "@lr/ledger";
import { postingPairs } from "@lr/ledger/testing";
import { EAppError, manualClock } from "@lr/shared";
import type { TDatabase } from "@lr/shared/db";
import { A } from "@mobily/ts-belt";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { reconExceptions, settlementBatches, type TExceptionRow } from "../db/schema";
import type { TParsedStatement, TParsedStatementLine } from "../parse/types";
import { writeBankCsv, writeSettlementCsv } from "../parse/writers";
import { BANK_ACCOUNT, CAPTURES, qrisSettlement } from "../test-scenario";
import { openReconTestDatabase, postCapture, reconDeps, TEST_HOLDER, testStatement } from "../test-support";
import { importSettlement } from "./import-settlement";
import { importStatement, type TStatementImportSummary } from "./import-statement";
import { CHECK_FAILURE } from "./statement-checks";

const clock = manualClock(new Date("2026-10-08T02:00:00Z"));
let database: TDatabase;

const detailsOf = async (promise: Promise<unknown>): Promise<Record<string, unknown> | null> =>
	promise.then(
		(): null => null,
		(error: unknown): Record<string, unknown> =>
			error instanceof EAppError
				? { code: error.code, ...(error.details as object) }
				: { error: String(error) },
	);

const statement = (from: string, to: string, opening: number): TParsedStatement =>
	testStatement(BANK_ACCOUNT, from, to, opening, [
		{ date: from, description: "SETORAN TUNAI", amount: 1_000_000 },
		{ date: to, description: "BIAYA ADM", amount: -15_000 },
	]);

const importOf = (content: string, fileName = "bank.csv"): Promise<TStatementImportSummary> =>
	importStatement(reconDeps(database, clock), { fileName, content });

beforeAll(async (): Promise<void> => {
	database = await openReconTestDatabase();
	await A.reduce(CAPTURES, Promise.resolve(), async (previous, capture): Promise<void> => {
		await previous;
		await postCapture(database, clock, capture);
	});
});

afterAll(async (): Promise<void> => {
	await database.close();
});

describe("statement import", (): void => {
	it("accepts a statement whose lines carry the opening balance to the closing balance", async (): Promise<void> => {
		const summary = await importOf(
			writeBankCsv(statement("2026-10-01", "2026-10-02", 10_000_000), TEST_HOLDER),
		);
		expect(summary).toMatchObject({
			lineCount: 2,
			credits: 1_000_000,
			debits: -15_000,
			closingBalance: 10_985_000,
		});
		expect(summary.bankAccountNo).not.toContain("0001234");
	});

	it("refuses a closing balance or a running balance that does not follow from the lines", async (): Promise<void> => {
		const base = statement("2026-10-03", "2026-10-04", 10_985_000);
		const wrongClose = writeBankCsv({ ...base, closingBalance: base.closingBalance + 1 }, TEST_HOLDER);
		const jump = writeBankCsv(
			{
				...base,
				lines: A.mapWithIndex(
					base.lines,
					(i: number, line: TParsedStatementLine): TParsedStatementLine =>
						i === 0 ? { ...line, balanceAfter: 1 } : line,
				),
			},
			TEST_HOLDER,
		);
		expect(await detailsOf(importOf(wrongClose))).toMatchObject({
			code: ERROR_CODE.STATEMENT_TOTALS_MISMATCH,
			reason: CHECK_FAILURE.CLOSING_BALANCE,
		});
		expect(await detailsOf(importOf(jump))).toMatchObject({ reason: CHECK_FAILURE.RUNNING_BALANCE, line: 1 });
	});

	it("refuses the same file twice, a gap, an overlap and an opening that is not the last closing", async (): Promise<void> => {
		const first = writeBankCsv(statement("2026-10-01", "2026-10-02", 10_000_000), TEST_HOLDER);
		expect(await detailsOf(importOf(first))).toMatchObject({ code: ERROR_CODE.IMPORT_DUPLICATE_FILE });
		const gap = writeBankCsv(statement("2026-10-05", "2026-10-06", 10_985_000), TEST_HOLDER);
		const overlap = writeBankCsv(statement("2026-10-02", "2026-10-03", 10_985_000), TEST_HOLDER);
		const reopened = writeBankCsv(statement("2026-10-03", "2026-10-04", 9_000_000), TEST_HOLDER);
		expect(await detailsOf(importOf(gap))).toMatchObject({
			code: ERROR_CODE.STATEMENT_CHAIN_BROKEN,
			reason: CHECK_FAILURE.GAP,
		});
		expect(await detailsOf(importOf(overlap))).toMatchObject({ reason: CHECK_FAILURE.OVERLAP });
		expect(await detailsOf(importOf(reopened))).toMatchObject({ reason: CHECK_FAILURE.OPENING_BALANCE });
		const next = await importOf(writeBankCsv(statement("2026-10-03", "2026-10-04", 10_985_000), TEST_HOLDER));
		expect(next.openingBalance).toBe(10_985_000);
	});
});

describe("settlement import", (): void => {
	it("moves the batch from clearing to in transit at contracted fees and books the surcharge as fee variance", async (): Promise<void> => {
		const summary = await importSettlement(reconDeps(database, clock), {
			provider: PROVIDER.QRIS,
			fileName: "qris.csv",
			content: writeSettlementCsv(PROVIDER.QRIS, qrisSettlement(500)),
		});
		expect(summary.matching).toEqual({ matched: 3, exceptions: 1 });
		const [batch] = await database.db.select().from(settlementBatches);
		const journal = await getJournal(database.db, batch?.journalId ?? 0);
		expect(postingPairs(journal?.postings ?? [])).toEqual([
			[ACCOUNT_CODE.CASH_IN_TRANSIT, 465_713],
			[ACCOUNT_CODE.MDR_QRIS, 3_287],
			[ACCOUNT_CODE.FEE_VARIANCE, 500],
			[ACCOUNT_CODE.CLEARING_QRIS, -469_500],
		]);
		const [variance] = await database.db.select().from(reconExceptions);
		expect(variance).toMatchObject({ kind: EXCEPTION_KIND.AMOUNT_MISMATCH, amount: 500, difference: 500 });
	});

	it("refuses a batch that was already imported, and flags settled payments the ledger never captured", async (): Promise<void> => {
		const again = writeSettlementCsv(PROVIDER.QRIS, qrisSettlement(0));
		expect(
			await detailsOf(
				importSettlement(reconDeps(database, clock), {
					provider: PROVIDER.QRIS,
					fileName: "q2.csv",
					content: again,
				}),
			),
		).toMatchObject({
			code: ERROR_CODE.SETTLEMENT_BATCH_EXISTS,
		});
		const unknown = {
			provider: PROVIDER.EWALLET,
			batches: [
				{
					batchId: "DMP-STL-20261007",
					payoutDate: "2026-10-07",
					lines: [
						{
							lineNo: 1,
							providerTxnId: "ETX-1",
							orderRef: "INV-20261006-0004",
							transactedAt: new Date("2026-10-06T03:00:00Z"),
							gross: 87_500,
							fee: 1_313,
							net: 86_187,
						},
						{
							lineNo: 2,
							providerTxnId: "ETX-1",
							orderRef: "INV-20261006-0004",
							transactedAt: new Date("2026-10-06T03:00:00Z"),
							gross: 87_500,
							fee: 1_313,
							net: 86_187,
						},
						{
							lineNo: 3,
							providerTxnId: "ETX-GHOST",
							orderRef: "INV-20261006-0099",
							transactedAt: new Date("2026-10-06T05:00:00Z"),
							gross: 64_000,
							fee: 960,
							net: 63_040,
						},
					],
				},
			],
		};
		const summary = await importSettlement(reconDeps(database, clock), {
			provider: PROVIDER.EWALLET,
			fileName: "dompet.csv",
			content: writeSettlementCsv(PROVIDER.EWALLET, unknown),
		});
		expect(summary.matching).toEqual({ matched: 1, exceptions: 2 });
		const kinds = A.map(
			await database.db.select().from(reconExceptions),
			(row: TExceptionRow): TExceptionKind => row.kind,
		);
		expect(kinds).toEqual(expect.arrayContaining([EXCEPTION_KIND.DUPLICATE, EXCEPTION_KIND.UNMATCHED]));
	});
});
