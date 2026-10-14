import { describe, expect, it } from "vitest";
import {
	formatBasisPoints,
	formatCompactRupiah,
	formatConfidence,
	formatDate,
	formatDateTime,
	formatRupiah,
	formatSignedRupiah,
} from "./format";

describe("format", (): void => {
	it("writes whole rupiah with Indonesian grouping and a leading minus", (): void => {
		expect(formatRupiah(1_250_000)).toBe("Rp 1.250.000");
		expect(formatRupiah(-15_000)).toBe("-Rp 15.000");
		expect(formatSignedRupiah(7_500)).toBe("+Rp 7.500");
		expect(formatCompactRupiah(292_409_673)).toBe("Rp 292,4\u00a0jt");
	});

	it("shows dates and times in WIB whatever the browser time zone", (): void => {
		expect(formatDate("2026-10-06")).toBe("6 Oct 2026");
		expect(formatDateTime("2026-10-13T02:00:00.000Z")).toBe("13 Oct 2026, 09:00 WIB");
	});

	it("turns basis points and per-mille confidence into percentages", (): void => {
		expect(formatBasisPoints(70)).toBe("0.70%");
		expect(formatConfidence(895)).toBe("90%");
	});
});
