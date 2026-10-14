import {
	ACCOUNT_CODE,
	ERROR_CODE,
	EXCEPTION_STATUS,
	LINE_STATE,
	PROVIDER,
	RESOLUTION_ACTION,
	type TAccountBalanceWire,
	type TAgeing,
	type TApiErrorBody,
	type TCashPosition,
	type TDecisionWire,
	type TExceptionPageWire,
	type TExceptionWire,
	type TFeeAnalysis,
	type TJournalSummaryWire,
	type TJournalWire,
	type TMatchRunWire,
	type TPage,
	type TPaymentIntentWire,
	type TWorkbench,
} from "@lr/contracts";
import { postingPairs } from "@lr/ledger/testing";
import { vaNumberFor } from "@lr/payments";
import { signedRequest, TEST_EVENT_KIND, vaBody } from "@lr/payments/testing";
import { bankCsv } from "@lr/reconciliation/testing";
import { manualClock } from "@lr/shared";
import { A } from "@mobily/ts-belt";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestApi, postJson, type TTestApi } from "./test-support";

const clock = manualClock(new Date("2026-10-06T02:00:00Z"));
let api: TTestApi;
let statementCsv = "";

const read = async <T>(response: Response | Promise<Response>): Promise<T> =>
	(await (await response).json()) as T;
const get = <T>(path: string): Promise<T> => read<T>(api.app.request(path));

const payVa = async (orderRef: string, amount: number): Promise<void> => {
	const intent = await read<TPaymentIntentWire>(
		postJson(api, "/api/payments", {
			orderRef,
			provider: PROVIDER.VA,
			amount,
			expiresAt: "2026-10-07T00:00:00.000Z",
		}),
	);
	const body = vaBody(
		{
			eventId: `va-${orderRef}`,
			kind: TEST_EVENT_KIND.PAID,
			orderRef,
			txnId: `va-${orderRef}`,
			amount,
			at: clock.now(),
		},
		vaNumberFor(intent.id),
	);
	const request = signedRequest(PROVIDER.VA, body, clock.now());
	await api.app.request(request.path, { method: "POST", headers: { ...request.headers }, body });
};

beforeAll(async (): Promise<void> => {
	api = await createTestApi(clock);
	await payVa("INV-20261006-0201", 250_000);
	await payVa("INV-20261006-0202", 300_000);
	await api.deps.relayer.drain();
	statementCsv = bankCsv("777000999001", "2026-10-06", "2026-10-06", 5_000_000, [
		{ date: "2026-10-06", description: "TRF VA 7770100000000001 BUDI S", amount: 246_000 },
		{ date: "2026-10-06", description: "TRF VA PEMBAYARAN", amount: 296_000 },
		{ date: "2026-10-06", description: "TRF DARI CV CONTOH JAYA", amount: 1_250_000 },
	]);
	clock.set(new Date("2026-10-07T02:00:00Z"));
});

afterAll(async (): Promise<void> => {
	await api.deps.database.close();
});

describe("reconciliation over HTTP", (): void => {
	it("imports a statement once and refuses the same file again", async (): Promise<void> => {
		const first = await postJson(api, "/api/imports/statements", {
			fileName: "bank.csv",
			content: statementCsv,
		});
		const again = await postJson(api, "/api/imports/statements", {
			fileName: "bank.csv",
			content: statementCsv,
		});
		expect(first.status).toBe(201);
		expect(again.status).toBe(409);
		expect((await read<TApiErrorBody>(again)).error.code).toBe(ERROR_CODE.IMPORT_DUPLICATE_FILE);
	});

	it("runs matching, then lets a person confirm the suggestion shown on the workbench", async (): Promise<void> => {
		const run = await read<TMatchRunWire>(postJson(api, "/api/reconciliation/run", {}));
		expect(run).toMatchObject({ confirmed: 1, suggested: 1, unmatched: 1, exceptionsOpened: 1 });
		const workbench = await get<TWorkbench>("/api/workbench");
		const suggested = A.find(workbench.lines, (line): boolean => line.state === LINE_STATE.SUGGESTED);
		const confirmed = await read<TDecisionWire>(
			postJson(api, `/api/matches/${suggested?.groupId}/confirm`, {}),
		);
		expect(confirmed.journalId).toBeGreaterThan(0);
		const after = await get<TWorkbench>("/api/workbench");
		expect(after.summary).toMatchObject({ matched: 2, exceptions: 1, suggested: 0 });
	});

	it("resolves the unmatched credit with a previewed journal, once", async (): Promise<void> => {
		const page = await get<TExceptionPageWire>("/api/exceptions");
		const exception = page.items[0] as TExceptionWire;
		const option = A.find(
			exception.options,
			(candidate): boolean => candidate.action === RESOLUTION_ACTION.RECORD_UNIDENTIFIED_RECEIPT,
		);
		expect(postingPairs(option?.postings ?? [])).toEqual([
			[ACCOUNT_CODE.BANK_OPERATING, 1_250_000],
			[ACCOUNT_CODE.SUSPENSE_RECEIPTS, -1_250_000],
		]);
		const path = `/api/exceptions/${exception.id}/resolve`;
		const resolved = await read<TExceptionWire>(
			postJson(api, path, { action: RESOLUTION_ACTION.RECORD_UNIDENTIFIED_RECEIPT }),
		);
		expect(resolved).toMatchObject({
			status: EXCEPTION_STATUS.RESOLVED,
			resolutionAction: RESOLUTION_ACTION.RECORD_UNIDENTIFIED_RECEIPT,
		});
		expect(
			(await postJson(api, path, { action: RESOLUTION_ACTION.RECORD_UNIDENTIFIED_RECEIPT })).status,
		).toBe(409);
		const journal = await get<TJournalWire>(`/api/journals/${resolved.resolutionJournalId}`);
		expect(journal.postings[0]).toMatchObject({
			accountCode: ACCOUNT_CODE.BANK_OPERATING,
			accountName: "Bank Demo operating account",
		});
	});

	it("corrects a journal only by reversal, once", async (): Promise<void> => {
		const journals = await get<TPage<TJournalSummaryWire>>(
			`/api/journals?account=${ACCOUNT_CODE.SUSPENSE_RECEIPTS}`,
		);
		const target = journals.items[0]?.id ?? 0;
		const reversed = await postJson(api, `/api/journals/${target}/reverse`, {
			reason: "Customer identified",
		});
		const replay = await postJson(api, `/api/journals/${target}/reverse`, { reason: "Customer identified" });
		const other = await api.app.request(`/api/journals/${target}/reverse`, {
			method: "POST",
			headers: { "content-type": "application/json", "x-actor": "dimas.pratama" },
			body: JSON.stringify({ reason: "Customer identified" }),
		});
		expect([reversed.status, replay.status, other.status]).toEqual([201, 200, 409]);
		const accounts = await get<ReadonlyArray<TAccountBalanceWire>>("/api/accounts");
		expect(
			A.find(accounts, (account): boolean => account.code === ACCOUNT_CODE.SUSPENSE_RECEIPTS)?.balance,
		).toBe(0);
	});

	it("serves the three reports", async (): Promise<void> => {
		const cash = await get<TCashPosition>("/api/reports/cash-position");
		const fees = await get<TFeeAnalysis>("/api/reports/fees");
		const ageing = await get<TAgeing>("/api/reports/ageing");
		expect(A.last(cash.days)).toMatchObject({ bankLedger: 1_792_000, bankStatement: 6_792_000 });
		expect(A.find(fees.rows, (row): boolean => row.provider === PROVIDER.VA)).toMatchObject({
			feesCharged: 8_000,
		});
		expect(ageing.rows.length).toBeGreaterThan(0);
	});
});
