import {
	ERROR_CODE,
	JOURNAL_KIND,
	PROVIDER,
	type TApiErrorBody,
	type TJournalSummaryWire,
	type TPage,
	WEBHOOK_OUTCOME,
} from "@lr/contracts";
import { qrisBody, signedRequest, TEST_EVENT_KIND } from "@lr/payments/testing";
import { APP_VERSION, manualClock } from "@lr/shared";
import { A } from "@mobily/ts-belt";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestApi, postJson, type TTestApi } from "./test-support";

const clock = manualClock(new Date("2026-10-06T03:00:00Z"));
const read = async <T>(response: Response): Promise<T> => (await response.json()) as T;
let api: TTestApi;

const webhook = async (body: string, signedAt: Date = clock.now()): Promise<Response> => {
	const request = signedRequest(PROVIDER.QRIS, body, signedAt);
	return api.app.request(request.path, {
		method: "POST",
		headers: { ...request.headers },
		body: request.rawBody,
	});
};

const paidBody = (eventId: string): string =>
	qrisBody({
		eventId,
		kind: TEST_EVENT_KIND.PAID,
		orderRef: "INV-20261006-0101",
		txnId: "QTX-101",
		amount: 152_000,
		at: clock.now(),
	});

beforeAll(async (): Promise<void> => {
	api = await createTestApi(clock);
	await postJson(api, "/api/payments", {
		orderRef: "INV-20261006-0101",
		provider: PROVIDER.QRIS,
		amount: 152_000,
		expiresAt: "2026-10-06T04:00:00.000Z",
	});
});

afterAll(async (): Promise<void> => {
	await api.deps.database.close();
});

describe("health", (): void => {
	it("serves the product version and echoes a valid request id", async (): Promise<void> => {
		const response = await api.app.request("/health", { headers: { "x-request-id": "req-test-0001" } });
		expect(response.status).toBe(200);
		expect(response.headers.get("x-request-id")).toBe("req-test-0001");
		expect(await read<unknown>(response)).toMatchObject({
			status: "ok",
			service: "api",
			version: APP_VERSION,
			database: "ok",
		});
	});
});

describe("webhooks over HTTP", (): void => {
	it("accepts a signed event once, de-duplicates the retry and posts the capture through the outbox", async (): Promise<void> => {
		const first = await webhook(paidBody("evt-api-1"));
		const retry = await webhook(paidBody("evt-api-1"));
		expect(await read<unknown>(first)).toMatchObject({
			received: true,
			outcome: "applied",
			event_id: "evt-api-1",
		});
		expect(await read<unknown>(retry)).toMatchObject({ outcome: WEBHOOK_OUTCOME.DUPLICATE_EVENT });
		await api.deps.relayer.drain();
		const journals = await read<TPage<TJournalSummaryWire>>(
			await api.app.request(`/api/journals?kind=${JOURNAL_KIND.PAYMENT_CAPTURED}`),
		);
		expect(journals.total).toBe(1);
	});

	it("answers a forged or replayed webhook with the error envelope and a 401", async (): Promise<void> => {
		const forged = await api.app.request("/webhooks/qris_demo", {
			method: "POST",
			headers: { "x-qris-signature": `t=${Math.floor(clock.now().getTime() / 1000)},v1=${"0".repeat(64)}` },
			body: paidBody("evt-api-2"),
		});
		const stale = await webhook(paidBody("evt-api-3"), new Date(clock.now().getTime() - 3_600_000));
		const forgedBody = await read<TApiErrorBody>(forged);
		expect(forged.status).toBe(401);
		expect(forgedBody.error).toMatchObject({
			code: ERROR_CODE.SIGNATURE_INVALID,
			details: { provider: PROVIDER.QRIS },
		});
		expect(forgedBody.error.request_id).toEqual(forged.headers.get("x-request-id"));
		expect(stale.status).toBe(401);
		expect((await read<TApiErrorBody>(stale)).error.code).toBe(ERROR_CODE.TIMESTAMP_OUT_OF_TOLERANCE);
		expect((await api.app.request("/webhooks/bank_unknown", { method: "POST", body: "{}" })).status).toBe(
			404,
		);
	});
});

describe("validation and routing", (): void => {
	it("reports each invalid field with its location", async (): Promise<void> => {
		const response = await api.app.request("/api/journals?limit=0&account=12");
		const body = await read<TApiErrorBody>(response);
		expect(response.status).toBe(422);
		expect(body.error.code).toBe(ERROR_CODE.VALIDATION);
		expect(A.map(body.error.details as ReadonlyArray<{ loc: string }>, (issue): string => issue.loc)).toEqual(
			["account", "limit"],
		);
	});

	it("answers unknown API paths with a 404 envelope", async (): Promise<void> => {
		const response = await api.app.request("/api/nothing-here");
		expect(response.status).toBe(404);
		expect((await read<TApiErrorBody>(response)).error.code).toBe(ERROR_CODE.NOT_FOUND);
	});
});
