import { ERROR_CODE, sumBy } from "@lr/contracts";
import { EAppError, fixedClock } from "@lr/shared";
import type { TDatabase } from "@lr/shared/db";
import { A } from "@mobily/ts-belt";
import { sql } from "drizzle-orm";
import fc from "fast-check";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { postJournal } from "./post-journal";
import { reverseJournal } from "./reverse-journal";
import {
	FAR_FUTURE,
	historyArb,
	instantArb,
	MODEL_START,
	modelBalances,
	nextKey,
	postAll,
	shapeArb,
	snapshot,
	type TShape,
	toDraft,
} from "./test-model";
import { openLedgerTestDatabase } from "./test-support";
import type { TJournal, TJournalDraft, TPosting, TPostingDraft } from "./types";

const clock = fixedClock(MODEL_START);
const RUNS = { numRuns: 30 };
let database: TDatabase;

const post = (drafts: ReadonlyArray<TJournalDraft>): Promise<ReadonlyArray<TJournal>> =>
	postAll(database.db, clock, drafts);
const balancesAt = (instants: ReadonlyArray<Date>): Promise<ReadonlyArray<number>> =>
	snapshot(database.db, instants);

beforeAll(async (): Promise<void> => {
	database = await openLedgerTestDatabase();
});

afterAll(async (): Promise<void> => {
	await database.close();
});

describe("ledger properties", (): void => {
	it("every posted journal balances, and an unbalanced one is refused without a trace", async (): Promise<void> => {
		await fc.assert(
			fc.asyncProperty(
				historyArb,
				fc.integer({ min: 1, max: 1_000 }),
				async (history, delta): Promise<void> => {
					const journals = await post(A.map(history, toDraft));
					A.forEach(journals, (journal): void =>
						expect(sumBy(journal.postings, (p: TPosting): number => p.amount)).toBe(0),
					);
					const draft = toDraft(history[0] as TShape);
					const broken = {
						...draft,
						lines: A.mapWithIndex(
							draft.lines,
							(i, line): TPostingDraft => (i === 0 ? { ...line, amount: line.amount + delta } : line),
						),
					};
					const refused = await postJournal(database.db, broken, clock).catch(
						(error: unknown): unknown => error,
					);
					expect(refused instanceof EAppError && refused.code).toBe(ERROR_CODE.UNBALANCED_JOURNAL);
					const offenders = await database.db.execute(
						sql`select journal_id from ledger_postings group by journal_id having sum(amount) <> 0`,
					);
					expect(offenders.rows).toEqual([]);
					const keys = await database.db.execute(
						sql`select 1 from ledger_journals where idempotency_key = ${broken.idempotencyKey}`,
					);
					expect(keys.rows).toEqual([]);
				},
			),
			RUNS,
		);
		const trial = await database.db.execute(
			sql`select coalesce(sum(amount), 0)::text as total from ledger_postings`,
		);
		expect(trial.rows).toEqual([{ total: "0" }]);
	});

	it("a balance at any instant equals the sum of postings effective by then", async (): Promise<void> => {
		await fc.assert(
			fc.asyncProperty(
				historyArb,
				fc.array(instantArb, { minLength: 1, maxLength: 4 }),
				async (history, instants): Promise<void> => {
					const drafts = A.map(history, toDraft);
					const before = await balancesAt(instants);
					await post(drafts);
					const after = await balancesAt(instants);
					const model = modelBalances(drafts, instants);
					expect(A.mapWithIndex(after, (i, value): number => value - (before[i] ?? 0))).toEqual(model);
				},
			),
			RUNS,
		);
	});

	it("reversing journals restores every balance at every instant", async (): Promise<void> => {
		await fc.assert(
			fc.asyncProperty(
				historyArb,
				fc.array(fc.boolean(), { minLength: 8, maxLength: 8 }),
				fc.array(instantArb, { minLength: 1, maxLength: 3 }),
				async (history, reverseMask, instants): Promise<void> => {
					const probes = A.append(instants, FAR_FUTURE);
					const drafts = A.map(history, toDraft);
					const before = await balancesAt(probes);
					const journals = await post(drafts);
					const reversed = A.filterWithIndex(journals, (index): boolean => reverseMask[index] === true);
					await A.reduce(reversed, Promise.resolve(), async (previous, journal): Promise<void> => {
						await previous;
						await reverseJournal(
							database.db,
							{
								journalId: journal.id,
								reason: "Property test",
								idempotencyKey: nextKey(),
								effectiveAt: journal.effectiveAt,
							},
							clock,
						);
					});
					const kept = A.filterWithIndex(drafts, (index): boolean => reverseMask[index] !== true);
					const after = await balancesAt(probes);
					expect(A.mapWithIndex(after, (i, value): number => value - (before[i] ?? 0))).toEqual(
						modelBalances(kept, probes),
					);
				},
			),
			RUNS,
		);
	});

	it("posting the same request twice changes nothing the second time", async (): Promise<void> => {
		await fc.assert(
			fc.asyncProperty(shapeArb, async (shape): Promise<void> => {
				const draft = toDraft(shape);
				const first = await postJournal(database.db, draft, clock);
				const before = await balancesAt([FAR_FUTURE]);
				const second = await postJournal(database.db, draft, clock);
				expect(second.replayed).toBe(true);
				expect(second.journal.id).toBe(first.journal.id);
				expect(await balancesAt([FAR_FUTURE])).toEqual(before);
			}),
			RUNS,
		);
	});
});
