import {
	ACCOUNT_CODE,
	ERROR_CODE,
	EXCEPTION_KIND,
	EXCEPTION_STATUS,
	EXCEPTION_SUBJECT,
	PROVIDER,
	RESOLUTION_ACTION,
	type TExceptionKind,
} from "@lr/contracts";
import { balancesAt, getJournal } from "@lr/ledger";
import { postingPairs, type TPostingPair } from "@lr/ledger/testing";
import { EAppError } from "@lr/shared";
import { A } from "@mobily/ts-belt";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { TExceptionRow } from "../db/schema";
import { runMatching } from "../matching/run-matching";
import { BATCH_NET, buildScenario, type TScenario } from "../test-scenario";
import { listExceptions } from "./queries";
import { resolutionOptions } from "./resolution";
import { assignException, resolveException } from "./service";

let scenario: TScenario;
const FAR = new Date("2026-12-31T00:00:00Z");
const SHORTFALL = 7_500;

const codeOf = async (promise: Promise<unknown>): Promise<string | null> =>
	promise.then(
		(): null => null,
		(error: unknown): string => (error instanceof EAppError ? error.code : String(error)),
	);

const openOf = async (kind: TExceptionKind): Promise<ReadonlyArray<TExceptionRow>> =>
	(await listExceptions(scenario.database.db, { view: "active", kind, limit: 50, offset: 0 })).items;

const postingsOf = async (journalId: number | null): Promise<ReadonlyArray<TPostingPair>> =>
	postingPairs((await getJournal(scenario.database.db, journalId ?? 0))?.postings ?? []);

beforeAll(async (): Promise<void> => {
	scenario = await buildScenario(BATCH_NET - SHORTFALL);
	await runMatching(scenario.deps);
});

afterAll(async (): Promise<void> => {
	await scenario.database.close();
});

describe("resolution options", (): void => {
	it("offers actions that fit the kind of exception and the direction of the money", (): void => {
		const context = {
			id: 1,
			provider: PROVIDER.QRIS,
			kind: EXCEPTION_KIND.AMOUNT_MISMATCH,
			subjectType: EXCEPTION_SUBJECT.MATCH_GROUP,
		};
		expect(
			resolutionOptions({ ...context, post: { account: ACCOUNT_CODE.CASH_IN_TRANSIT, amount: -10 } }),
		).toEqual([
			RESOLUTION_ACTION.ACCEPT_AS_FEE,
			RESOLUTION_ACTION.CLAIM_FROM_PROVIDER,
			RESOLUTION_ACTION.WRITE_OFF,
		]);
		expect(
			resolutionOptions({
				...context,
				subjectType: EXCEPTION_SUBJECT.STATEMENT_LINE,
				post: { account: ACCOUNT_CODE.BANK_OPERATING, amount: -15_000 },
			}),
		).toEqual([RESOLUTION_ACTION.RECORD_BANK_CHARGE, RESOLUTION_ACTION.CLAIM_FROM_PROVIDER]);
	});
});

describe("resolving exceptions", (): void => {
	it("confirms a short-paid batch and books the shortfall as a provider fee in one step", async (): Promise<void> => {
		const [mismatch] = await openOf(EXCEPTION_KIND.AMOUNT_MISMATCH);
		expect(mismatch).toMatchObject({
			amount: SHORTFALL,
			difference: -SHORTFALL,
			subjectType: EXCEPTION_SUBJECT.MATCH_GROUP,
		});
		const resolved = await resolveException(
			scenario.deps,
			mismatch?.id ?? 0,
			{ action: RESOLUTION_ACTION.ACCEPT_AS_FEE, note: "Provider confirmed a manual adjustment" },
			"ayu.lestari",
		);
		expect(await postingsOf(resolved.resolutionJournalId)).toEqual([
			[ACCOUNT_CODE.CASH_IN_TRANSIT, -SHORTFALL],
			[ACCOUNT_CODE.MDR_QRIS, SHORTFALL],
		]);
		expect((await balancesAt(scenario.database.db, { asOf: FAR }))[ACCOUNT_CODE.CASH_IN_TRANSIT] ?? 0).toBe(
			0,
		);
	});

	it("records an unexplained credit in suspense and a bank fee as a charge, and takes the lines off the workbench", async (): Promise<void> => {
		const lines = await openOf(EXCEPTION_KIND.UNMATCHED);
		const credit = A.find(lines, (row): boolean => row.difference === 1_250_000);
		const charge = A.find(lines, (row): boolean => row.difference === -15_000);
		const receipt = await resolveException(
			scenario.deps,
			credit?.id ?? 0,
			{ action: RESOLUTION_ACTION.RECORD_UNIDENTIFIED_RECEIPT, note: null },
			"ayu.lestari",
		);
		const fee = await resolveException(
			scenario.deps,
			charge?.id ?? 0,
			{ action: RESOLUTION_ACTION.RECORD_BANK_CHARGE, note: null },
			"ayu.lestari",
		);
		expect(await postingsOf(receipt.resolutionJournalId)).toEqual([
			[ACCOUNT_CODE.BANK_OPERATING, 1_250_000],
			[ACCOUNT_CODE.SUSPENSE_RECEIPTS, -1_250_000],
		]);
		expect(await postingsOf(fee.resolutionJournalId)).toEqual([
			[ACCOUNT_CODE.BANK_OPERATING, -15_000],
			[ACCOUNT_CODE.BANK_CHARGES, 15_000],
		]);
		const rerun = await runMatching(scenario.deps);
		expect(rerun.exceptions.opened).toBe(0);
	});

	it("claims a late settlement from the provider and approves a refund for a customer who paid twice", async (): Promise<void> => {
		const [late] = await openOf(EXCEPTION_KIND.LATE);
		const claim = await resolveException(
			scenario.deps,
			late?.id ?? 0,
			{ action: RESOLUTION_ACTION.CLAIM_FROM_PROVIDER, note: null },
			"dimas.pratama",
		);
		expect(await postingsOf(claim.resolutionJournalId)).toEqual([
			[ACCOUNT_CODE.CLEARING_EWALLET, -60_000],
			[ACCOUNT_CODE.PROVIDER_CLAIMS, 60_000],
		]);
		const duplicate = A.find(
			await openOf(EXCEPTION_KIND.DUPLICATE),
			(row): boolean => row.subjectType === EXCEPTION_SUBJECT.CAPTURE,
		);
		const refund = await resolveException(
			scenario.deps,
			duplicate?.id ?? 0,
			{ action: RESOLUTION_ACTION.REFUND_CUSTOMER, note: null },
			"dimas.pratama",
		);
		expect(await postingsOf(refund.resolutionJournalId)).toEqual([
			[ACCOUNT_CODE.CUSTOMER_DEPOSITS, 99_000],
			[ACCOUNT_CODE.REFUNDS_PAYABLE, -99_000],
		]);
	});

	it("assigns, refuses an action that does not fit, and refuses to resolve twice", async (): Promise<void> => {
		const duplicate = A.find(
			await openOf(EXCEPTION_KIND.DUPLICATE),
			(row): boolean => row.subjectType === EXCEPTION_SUBJECT.STATEMENT_LINE,
		);
		const assigned = await assignException(
			scenario.deps,
			duplicate?.id ?? 0,
			{ assignee: "Sari Wulandari" },
			"ayu.lestari",
		);
		expect(assigned).toMatchObject({ status: EXCEPTION_STATUS.ASSIGNED, assignee: "Sari Wulandari" });
		expect(
			await codeOf(
				resolveException(
					scenario.deps,
					assigned.id,
					{ action: RESOLUTION_ACTION.WRITE_OFF, note: null },
					"ayu.lestari",
				),
			),
		).toBe(ERROR_CODE.RESOLUTION_NOT_ALLOWED);
		await resolveException(
			scenario.deps,
			assigned.id,
			{ action: RESOLUTION_ACTION.RETURN_TO_PROVIDER, note: null },
			"ayu.lestari",
		);
		expect(
			await codeOf(
				resolveException(
					scenario.deps,
					assigned.id,
					{ action: RESOLUTION_ACTION.RETURN_TO_PROVIDER, note: null },
					"ayu.lestari",
				),
			),
		).toBe(ERROR_CODE.EXCEPTION_ALREADY_RESOLVED);
	});

	it("keeps the whole ledger balanced after every resolution", async (): Promise<void> => {
		const trial = await scenario.database.db.execute(
			sql`select coalesce(sum(amount), 0)::text as total from ledger_postings`,
		);
		expect(trial.rows).toEqual([{ total: "0" }]);
	});
});
