import { afterEach, describe, expect, it, vi } from "vitest";
import { apiGet, apiPost, CLIENT_ERROR, EApiError, withQuery } from "./api";

const respond = (status: number, body: unknown): void => {
	vi.stubGlobal(
		"fetch",
		vi.fn(
			async (): Promise<Response> =>
				new Response(JSON.stringify(body), { status, headers: { "x-request-id": "req-1" } }),
		),
	);
};

afterEach((): void => {
	vi.unstubAllGlobals();
});

describe("api client", (): void => {
	it("turns the server's error envelope into a typed error with the request id", async (): Promise<void> => {
		respond(409, { error: { code: "match_conflict", message: "x", details: null, request_id: "req-42" } });
		const error = await apiPost("/api/matches", {}).catch((caught: unknown): unknown => caught);
		expect(error).toBeInstanceOf(EApiError);
		expect(error).toMatchObject({ code: "match_conflict", status: 409, requestId: "req-42" });
	});

	it("reports an unreachable server as a network error", async (): Promise<void> => {
		vi.stubGlobal(
			"fetch",
			vi.fn(async (): Promise<Response> => Promise.reject(new TypeError("offline"))),
		);
		const error = await apiGet("/api/meta").catch((caught: unknown): unknown => caught);
		expect(error).toMatchObject({ code: CLIENT_ERROR.NETWORK, status: 0 });
	});

	it("drops empty query values", (): void => {
		expect(withQuery("/api/journals", { q: "", kind: "bank_receipt", limit: 25, offset: undefined })).toBe(
			"/api/journals?kind=bank_receipt&limit=25",
		);
	});
});
