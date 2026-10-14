import { ACCOUNT_CODE, ERROR_CODE } from "@lr/contracts";
import { EAppError, fixedClock, manualClock } from "@lr/shared";
import { PG_ERROR, pgErrorCode, type TDatabase } from "@lr/shared/db";
import { A } from "@mobily/ts-belt";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { balanceAt } from "./balances";
import { postJournal } from "./post-journal";
import { getJournal } from "./queries";
import { reverseJournal } from "./reverse-journal";
import { openLedgerTestDatabase, simpleDraft } from "./test-support";
import type { TPosting } from "./types";

const T0 = new Date("2026-10-01T02:00:00Z");
const clock = fixedClock(T0);
let database: TDatabase;

const errorCodeOf = async (promise: Promise<unknown>): Promise<string> => {
	const error = await promise.then(
		(): unknown => null,
		(caught: unknown): unknown => caught,
	);
	return error instanceof EAppError ? error.code : (pgErrorCode(error) ?? String(error));
};

beforeAll(async (): Promise<void> => {
	database = await openLedgerTestDatabase();
});

afterAll(async (): Promise<void> => {
	await database.close();
});

describe("postJournal", (): void => {
	it("posts a balanced journal with numbered postings", async (): Promise<void> => {
		const result = await postJournal(database.db, simpleDraft("unit-1", 150_000, T0), clock);
		expect(result.replayed).toBe(false);
		expect(
			A.map(result.journal.postings, (posting: TPosting): readonly [number, number] => [
				posting.lineNo,
				posting.amount,
			]),
		).toEqual([
			[1, 150_000],
			[2, -150_000],
		]);
	});

	it("rejects an unbalanced, short or out-of-range draft before it reaches the database", async (): Promise<void> => {
		const base = simpleDraft("unit-bad", 1_000, T0);
		const unbalanced = { ...base, lines: [base.lines[0], { accountCode: ACCOUNT_CODE.SALES, amount: -999 }] };
		const single = { ...base, lines: [{ accountCode: ACCOUNT_CODE.SALES, amount: 0 }] };
		const fractional = { ...base, lines: [{ ...base.lines[0], amount: 0.5 }, base.lines[1]] };
		expect(await errorCodeOf(postJournal(database.db, unbalanced as typeof base, clock))).toBe(
			ERROR_CODE.UNBALANCED_JOURNAL,
		);
		expect(await errorCodeOf(postJournal(database.db, single as typeof base, clock))).toBe(
			ERROR_CODE.UNBALANCED_JOURNAL,
		);
		expect(await errorCodeOf(postJournal(database.db, fractional as typeof base, clock))).toBe(
			ERROR_CODE.AMOUNT_OUT_OF_RANGE,
		);
	});

	it("returns the first journal on a retry and refuses the same key with different content", async (): Promise<void> => {
		const first = await postJournal(database.db, simpleDraft("unit-idem", 25_000, T0), clock);
		const retry = await postJournal(database.db, simpleDraft("unit-idem", 25_000, T0), clock);
		expect(retry.replayed).toBe(true);
		expect(retry.journal.id).toBe(first.journal.id);
		expect(await errorCodeOf(postJournal(database.db, simpleDraft("unit-idem", 26_000, T0), clock))).toBe(
			ERROR_CODE.IDEMPOTENCY_CONFLICT,
		);
	});
});

describe("database guarantees", (): void => {
	it("refuses an unbalanced journal written straight to the tables", async (): Promise<void> => {
		const attempt = database.db.transaction(async (tx): Promise<void> => {
			const inserted = await tx.execute(
				sql`insert into ledger_journals (kind, description, idempotency_key, request_hash, effective_at, recorded_at) values ('manual', 'raw', 'raw-1', 'x', now(), now()) returning id`,
			);
			const id = (inserted.rows[0] as { id: number }).id;
			await tx.execute(
				sql`insert into ledger_postings (journal_id, line_no, account_code, amount) values (${id}, 1, '1101', 100), (${id}, 2, '4101', -90)`,
			);
		});
		expect(await errorCodeOf(attempt)).toBe(PG_ERROR.UNBALANCED_JOURNAL);
	});

	it("refuses a journal with no postings", async (): Promise<void> => {
		const attempt = database.db.execute(
			sql`insert into ledger_journals (kind, description, idempotency_key, request_hash, effective_at, recorded_at) values ('manual', 'raw', 'raw-2', 'x', now(), now())`,
		);
		expect(await errorCodeOf(attempt)).toBe(PG_ERROR.UNBALANCED_JOURNAL);
	});

	it("blocks update, delete and truncate on journals and postings", async (): Promise<void> => {
		await postJournal(database.db, simpleDraft("unit-immutable", 10_000, T0), clock);
		const statements = [
			sql`update ledger_postings set amount = amount * 2`,
			sql`delete from ledger_postings`,
			sql`update ledger_journals set description = 'edited'`,
			sql`delete from ledger_journals`,
			sql`truncate ledger_postings, ledger_journals`,
		];
		for (const statement of statements) {
			expect(await errorCodeOf(database.db.execute(statement))).toBe(PG_ERROR.IMMUTABLE_LEDGER);
		}
	});
});

describe("reverseJournal", (): void => {
	it("mirrors the original once, replays the same request and refuses a second reversal", async (): Promise<void> => {
		const original = await postJournal(database.db, simpleDraft("unit-rev", 70_000, T0), clock);
		const input = { journalId: original.journal.id, reason: "Posted twice", idempotencyKey: "unit-rev-r1" };
		const reversal = await reverseJournal(database.db, input, clock);
		expect(reversal.journal.reversesJournalId).toBe(original.journal.id);
		expect(A.map(reversal.journal.postings, (posting: TPosting): number => posting.amount)).toEqual([
			-70_000, 70_000,
		]);
		expect((await reverseJournal(database.db, input, clock)).replayed).toBe(true);
		expect(
			await errorCodeOf(reverseJournal(database.db, { ...input, idempotencyKey: "unit-rev-r2" }, clock)),
		).toBe(ERROR_CODE.ALREADY_REVERSED);
		expect(
			await errorCodeOf(
				reverseJournal(
					database.db,
					{ ...input, journalId: reversal.journal.id, idempotencyKey: "r3" },
					clock,
				),
			),
		).toBe(ERROR_CODE.REVERSAL_OF_REVERSAL);
		expect((await getJournal(database.db, original.journal.id))?.reversedByJournalId).toBe(
			reversal.journal.id,
		);
	});

	it("refuses a reversal that does not mirror its original, even written straight to the tables", async (): Promise<void> => {
		const original = await postJournal(database.db, simpleDraft("unit-rev-raw", 5_000, T0), clock);
		const attempt = database.db.transaction(async (tx): Promise<void> => {
			const inserted = await tx.execute(
				sql`insert into ledger_journals (kind, description, idempotency_key, request_hash, effective_at, recorded_at, reverses_journal_id) values ('reversal', 'raw', 'raw-3', 'x', now(), now(), ${original.journal.id}) returning id`,
			);
			const id = (inserted.rows[0] as { id: number }).id;
			await tx.execute(
				sql`insert into ledger_postings (journal_id, line_no, account_code, amount) values (${id}, 1, '1101', -4000), (${id}, 2, '4101', 4000)`,
			);
		});
		expect(await errorCodeOf(attempt)).toBe(PG_ERROR.REVERSAL_NOT_MIRRORED);
	});
});

describe("point-in-time balances", (): void => {
	it("reads balances by effective date and as known at a recording time", async (): Promise<void> => {
		const recording = manualClock(new Date("2026-10-05T00:00:00Z"));
		const account = ACCOUNT_CODE.PROVIDER_CLAIMS;
		const monday = new Date("2026-10-05T03:00:00Z");
		await postJournal(database.db, simpleDraft("pit-1", 1_000, monday, account), recording);
		recording.set(new Date("2026-10-07T03:00:00Z"));
		await postJournal(database.db, simpleDraft("pit-late", 500, monday, account), recording);
		const tuesday = new Date("2026-10-06T10:00:00Z");
		expect(await balanceAt(database.db, account, { asOf: new Date("2026-10-05T01:00:00Z") })).toBe(0);
		expect(await balanceAt(database.db, account, { asOf: tuesday })).toBe(1_500);
		expect(await balanceAt(database.db, account, { asOf: tuesday, knownAt: tuesday })).toBe(1_000);
	});
});
