import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { A, D } from "@mobily/ts-belt";
import { describe, expect, it } from "vitest";
import { COLOR, CSS_VARIABLE, contrastRatio, HEAT_RAMP, type TColorToken, textOn } from "./tokens";

const css = readFileSync(resolve(import.meta.dirname, "..", "styles", "tokens.css"), "utf8");

const cssValue = (variable: string): string | null =>
	new RegExp(`${variable}:\\s*(#[0-9a-f]{6});`, "i").exec(css)?.[1]?.toLowerCase() ?? null;

describe("design tokens", (): void => {
	it("define every colour once, identically, in CSS and in TypeScript", (): void => {
		A.forEach(D.keys(COLOR) as ReadonlyArray<TColorToken>, (token: TColorToken): void => {
			expect(cssValue(CSS_VARIABLE[token]), token).toBe(COLOR[token]);
		});
	});

	it("keep text at WCAG AA on the surfaces it is used on", (): void => {
		expect(contrastRatio(COLOR.INK, COLOR.PAPER)).toBeGreaterThanOrEqual(7);
		expect(contrastRatio(COLOR.INK_MUTED, COLOR.PAPER)).toBeGreaterThanOrEqual(4.5);
		expect(contrastRatio(COLOR.INK_SUBTLE, COLOR.SURFACE)).toBeGreaterThanOrEqual(4.5);
		expect(contrastRatio(COLOR.RED, COLOR.PAPER)).toBeGreaterThanOrEqual(4.5);
		expect(contrastRatio(COLOR.RED, COLOR.RED_SOFT)).toBeGreaterThanOrEqual(4.5);
		expect(contrastRatio(COLOR.SIDEBAR_MUTED, COLOR.INK)).toBeGreaterThanOrEqual(4.5);
	});

	it("keep status icons and form borders at 3:1, and treat mint and amber as icon colours only", (): void => {
		expect(contrastRatio(COLOR.MINT, COLOR.PAPER)).toBeGreaterThanOrEqual(3);
		expect(contrastRatio(COLOR.AMBER, COLOR.PAPER)).toBeGreaterThanOrEqual(3);
		expect(contrastRatio(COLOR.LINE_STRONG, COLOR.SURFACE)).toBeGreaterThanOrEqual(3);
		expect(contrastRatio(COLOR.MINT, COLOR.PAPER)).toBeLessThan(4.5);
		expect(contrastRatio(COLOR.AMBER, COLOR.PAPER)).toBeLessThan(4.5);
	});

	it("picks white or ink text on each heat step so cell labels stay readable", (): void => {
		A.forEach(HEAT_RAMP, (fill: string): void => {
			expect(contrastRatio(textOn(fill), fill)).toBeGreaterThanOrEqual(4.5);
		});
	});
});
