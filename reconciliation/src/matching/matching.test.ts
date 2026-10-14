import {
	ACCOUNT_CODE,
	ERROR_CODE,
	EXCEPTION_KIND,
	EXCEPTION_STATUS,
	JOURNAL_KIND,
	MATCH_SCOPE,
	MATCH_STATUS,
	MATCH_TIER,
	RESOLUTION_ACTION,
	type TWorkbench,
	type TWorkbenchLine,
} from "@lr/contracts";
import { balancesAt, getJournal } from "@lr/ledger";
import { postingPairs } from "@lr/ledger/testing";
import { EAppError } from "@lr/shared";
import type { TTx } from "@lr/shared/db";
import { A } from "@mobily/ts-belt";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { reconExceptions, type TMatchGroupRow } from "../db/schema";
import { listExceptions } from "../exceptions/queries";
import { buildScenario, type TScenario } from "../test-scenario";
import { getWorkbench } from "../workbench/query";
import { confirmMatch, manualMatch, rejectMatch } from "./decide";
import { insertGroup } from "./persist";
import { runMatching, type TMatchRunSummary } from "./run-matching";

let scenario: TScenario;
let firstRun: TMatchRunSummary;
const FAR = new Date("2026-12-31T00:00:00Z");

const codeOf = async (promise: Promise<unknown>): Promise<string | null> =>
	promise.then(
		(): null => null,
		(error: unknown): string | null => (error instanceof EAppError ? error.code : String(error)),
	);

const workbench = (): Promise<TWorkbench> =>
	getWorkbench(scenario.database.db, { from: "2026-10-06", to: "2026-10-07", asOf: "2026-10-08" });
const lineByDescription = async (description: string, amount: number): Promise<TWorkbenchLine | null> =>
	A.find(
		(await workbench()).lines,
		(line: TWorkbenchLine): boolean => line.description === description && line.amount === amount,
	) ?? null;

beforeAll(async (): Promise<void> => {
	scenario = await buildScenario();
	firstRun = await runMatching(scenario.deps);
});

afterAll(async (): Promise<void> => {
	await scenario.database.close();
});

describe("runMatching", (): void => {
	it("confirms reference and window matches, suggests fuzzy ones and flags the rest", (): void => {
		expect(firstRun).toMatchObject({ proposals: 5, confirmed: 3, suggested: 2, duplicates: 1, unmatched: 2 });
		expect(firstRun.exceptions.opened).toBe(5);
	});

	it("posts a balanced bank receipt for every confirmed match and nothing for suggestions", async (): Promise<void> => {
		const balances = await balancesAt(scenario.database.db, { asOf: FAR });
		expect(balances[ACCOUNT_CODE.BANK_OPERATING]).toBe(960_925);
		expect(balances[ACCOUNT_CODE.CASH_IN_TRANSIT] ?? 0).toBe(0);
		expect(balances[ACCOUNT_CODE.CLEARING_VA]).toBe(500_000);
		expect(balances[ACCOUNT_CODE.CLEARING_EWALLET]).toBe(60_000);
		const receipts = await scenario.database.db.execute(
			sql`select count(*)::int as count from ledger_journals where kind = ${JOURNAL_KIND.BANK_RECEIPT}`,
		);
		expect(receipts.rows).toEqual([{ count: 3 }]);
	});

	it("finds nothing new when it runs again", async (): Promise<void> => {
		const again = await runMatching(scenario.deps);
		expect(again).toMatchObject({ proposals: 0, duplicates: 0 });
		expect(again.exceptions.opened).toBe(0);
	});
});

describe("decisions", (): void => {
	it("posts the receipt net of the virtual account fee when a person confirms a suggestion", async (): Promise<void> => {
		const line = await lineByDescription("TRF VA PEMBAYARAN", 296_000);
		const decision = await confirmMatch(scenario.deps, line?.groupId ?? 0, "sari.wulandari");
		const journal = await getJournal(scenario.database.db, decision.journalId ?? 0);
		expect(postingPairs(journal?.postings ?? [])).toEqual([
			[ACCOUNT_CODE.BANK_OPERATING, 296_000],
			[ACCOUNT_CODE.MDR_VA, 4_000],
			[ACCOUNT_CODE.CLEARING_VA, -300_000],
		]);
		expect(await codeOf(confirmMatch(scenario.deps, line?.groupId ?? 0, "sari.wulandari"))).toBe(
			ERROR_CODE.MATCH_NOT_SUGGESTED,
		);
	});

	it("never proposes a rejected pairing again, and lets a person match by hand", async (): Promise<void> => {
		const line = await lineByDescription("TRF VA PEMBAYARAN TAGIHAN", 196_000);
		await rejectMatch(scenario.deps, line?.groupId ?? 0, "dimas.pratama");
		const rerun = await runMatching(scenario.deps);
		expect(rerun.proposals).toBe(0);
		const unmatched = await listExceptions(scenario.database.db, {
			view: "active",
			kind: EXCEPTION_KIND.UNMATCHED,
			limit: 50,
			offset: 0,
		});
		const forLine = A.find(unmatched.items, (row): boolean => row.subjectId === line?.id);
		expect(forLine?.status).toBe(EXCEPTION_STATUS.OPEN);
		const item = A.find(
			(await workbench()).items,
			(candidate): boolean => candidate.references[0] === "7770100000000003",
		);
		const manual = await manualMatch(
			scenario.deps,
			{ lineIds: [line?.id ?? ""], itemIds: [item?.id ?? ""] },
			"dimas.pratama",
		);
		expect(manual.journalId).not.toBeNull();
		const [cleared] = await scenario.database.db
			.select()
			.from(reconExceptions)
			.where(sql`${reconExceptions.id} = ${forLine?.id ?? 0}`);
		expect(cleared).toMatchObject({
			status: EXCEPTION_STATUS.RESOLVED,
			resolutionAction: RESOLUTION_ACTION.MATCHED,
		});
	});
});

describe("one statement line, one active match", (): void => {
	it("refuses a second active group for a line, in code and in the database", async (): Promise<void> => {
		const line = await lineByDescription("TRF VA 7770100000000001 BUDI S", 246_000);
		const attempt = scenario.database.db.transaction(
			async (tx: TTx): Promise<TMatchGroupRow> =>
				insertGroup(tx, {
					scope: MATCH_SCOPE.BANK,
					tier: MATCH_TIER.MANUAL,
					confidence: 1000,
					status: MATCH_STATUS.SUGGESTED,
					signature: "test",
					reasons: [],
					alternatives: [],
					statementAmount: 246_000,
					itemsAmount: 246_000,
					members: [{ memberType: "statement_line", memberId: line?.id ?? "", amount: 246_000 }],
					now: scenario.clock.now(),
					actor: null,
				}),
		);
		expect(await codeOf(attempt)).toBe(ERROR_CODE.MATCH_CONFLICT);
		const doubled = await scenario.database.db.execute(
			sql`select member_id from recon_match_members where active and member_type = 'statement_line' group by member_id having count(*) > 1`,
		);
		expect(doubled.rows).toEqual([]);
	});
});
