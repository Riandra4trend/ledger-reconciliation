import { ACCOUNT_CODE, journalNumber } from "@lr/contracts";
import { fixedClock } from "@lr/shared";
import type { TDatabase } from "@lr/shared/db";
import { A } from "@mobily/ts-belt";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { dailyBalances } from "./balances";
import { listJournals } from "./list-journals";
import { postJournal } from "./post-journal";
import { openLedgerTestDatabase, simpleDraft } from "./test-support";

const clock = fixedClock(new Date("2026-10-03T00:00:00Z"));
let database: TDatabase;

beforeAll(async (): Promise<void> => {
	database = await openLedgerTestDatabase();
	await postJournal(
		database.db,
		simpleDraft(
			"list-1",
			85_000_000,
			new Date("2026-09-30T16:00:00Z"),
			ACCOUNT_CODE.BANK_OPERATING,
			ACCOUNT_CODE.OPENING_EQUITY,
		),
		clock,
	);
	await postJournal(
		database.db,
		simpleDraft("list-2", 150_000, new Date("2026-10-01T03:00:00Z"), ACCOUNT_CODE.CLEARING_QRIS),
		clock,
	);
	await postJournal(
		database.db,
		simpleDraft("list-3", 40_000, new Date("2026-10-02T03:00:00Z"), ACCOUNT_CODE.BANK_OPERATING),
		clock,
	);
});

afterAll(async (): Promise<void> => {
	await database.close();
});

describe("listJournals", (): void => {
	it("reports each journal's own total and its movement on a filtered account", async (): Promise<void> => {
		const all = await listJournals(database.db, { limit: 10, offset: 0 });
		expect(A.map(all.items, (item): number => item.total)).toEqual([40_000, 150_000, 85_000_000]);
		const bank = await listJournals(database.db, {
			accountCode: ACCOUNT_CODE.BANK_OPERATING,
			limit: 10,
			offset: 0,
		});
		expect(bank.total).toBe(2);
		expect(A.map(bank.items, (item): number | null => item.accountAmount)).toEqual([40_000, 85_000_000]);
	});

	it("finds a journal by its number", async (): Promise<void> => {
		const found = await listJournals(database.db, { search: journalNumber(2), limit: 10, offset: 0 });
		expect(A.map(found.items, (item): number => item.id)).toEqual([2]);
	});
});

describe("dailyBalances", (): void => {
	it("carries the opening balance into each WIB day and adds that day's movements", async (): Promise<void> => {
		const series = await dailyBalances(
			database.db,
			[ACCOUNT_CODE.BANK_OPERATING],
			"2026-10-01",
			"2026-10-03",
		);
		expect(series[ACCOUNT_CODE.BANK_OPERATING]).toEqual([
			{ date: "2026-10-01", balance: 85_000_000 },
			{ date: "2026-10-02", balance: 85_040_000 },
			{ date: "2026-10-03", balance: 85_040_000 },
		]);
	});
});
