import { describe, expect, it } from "vitest";
import { nextParams } from "./use-query-params";

describe("nextParams", (): void => {
	it("sets new values, clears empty or null ones and keeps the rest", (): void => {
		const current = new URLSearchParams("state=suggested&line=L-1&page=2");
		const next = nextParams(current, { state: "matched", line: null, page: "", period: "2026-10-01" });
		expect(next.toString()).toBe("state=matched&period=2026-10-01");
		expect(current.toString()).toBe("state=suggested&line=L-1&page=2");
	});
});
