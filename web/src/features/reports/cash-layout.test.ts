import type { TCashPositionDay } from "@lr/contracts";
import { A } from "@mobily/ts-belt";
import { describe, expect, it } from "vitest";
import { CASH_FRAME, cashLayout } from "./cash-layout";

const day = (date: string, bank: number, transit: number, owed: number): TCashPositionDay => ({
	date,
	bankLedger: bank,
	bankStatement: bank,
	unreconciled: 0,
	inTransit: transit,
	clearing: { qris_demo: owed, va_bank_demo: 0, ewallet_demo: 0 },
	owedByProviders: owed,
	total: bank + transit + owed,
});

const DAYS = [
	day("2026-10-01", 85_000_000, 4_000_000, 6_000_000),
	day("2026-10-02", 90_000_000, 0, 3_000_000),
];

describe("cash layout", (): void => {
	it("stacks one segment per non-zero series, from the baseline, inside the plot", (): void => {
		const layout = cashLayout(DAYS, 800);
		expect(A.map(layout.bars, (bar): number => bar.segments.length)).toEqual([3, 2]);
		expect(layout.width).toBe(800);
		expect(
			A.every(layout.ticks, (tick): boolean => tick.y >= CASH_FRAME.TOP && tick.y <= layout.baseline),
		).toBe(true);
	});

	it("rounds only the top segment of each column", (): void => {
		const [first] = cashLayout(DAYS, 800).bars;
		const rounded = A.map(first?.segments ?? [], (segment): boolean => segment.path.includes("Q"));
		expect(rounded).toEqual([true, true, true]);
		const squareCorners = A.map(first?.segments ?? [], (segment): boolean =>
			/Q(\d+(\.\d+)?),(\d+(\.\d+)?) \1,\3/.test(segment.path),
		);
		expect(squareCorners).toEqual([true, true, false]);
	});

	it("never renders narrower than the minimum width and thins labels when days are dense", (): void => {
		const many = A.makeWithIndex(
			30,
			(index: number): TCashPositionDay => day(`2026-10-${String(index + 1).padStart(2, "0")}`, 1_000, 0, 0),
		);
		const layout = cashLayout(many, 200);
		expect(layout.width).toBe(CASH_FRAME.MIN_WIDTH);
		expect(A.length(A.filter(layout.bars, (bar): boolean => bar.showLabel))).toBeLessThan(30);
	});
});
