export const COLOR = {
	INK: "#0b2545",
	INK_RAISED: "#13355f",
	INK_MUTED: "#4b5d73",
	INK_SUBTLE: "#5d6d82",
	PAPER: "#f7f9fc",
	SURFACE: "#ffffff",
	SUNKEN: "#eef2f7",
	LINE: "#dbe2ea",
	LINE_STRONG: "#7d8da2",
	MINT: "#0f9d7a",
	MINT_SOFT: "#e3f4ef",
	AMBER: "#c27c0e",
	AMBER_SOFT: "#fbf1df",
	RED: "#c0362c",
	RED_SOFT: "#fbe9e7",
	NAVY_SOFT: "#e6ecf4",
	SIDEBAR_TEXT: "#ffffff",
	SIDEBAR_MUTED: "#a9b8cc",
	CHART_1: "#16416f",
	CHART_2: "#3f74b8",
	CHART_3: "#8fb3e3",
	HEAT_1: "#eef3fa",
	HEAT_2: "#c9daf1",
} as const;
export type TColorToken = keyof typeof COLOR;

export const CSS_VARIABLE: Readonly<Record<TColorToken, string>> = {
	INK: "--color-ink",
	INK_RAISED: "--color-ink-raised",
	INK_MUTED: "--color-ink-muted",
	INK_SUBTLE: "--color-ink-subtle",
	PAPER: "--color-paper",
	SURFACE: "--color-surface",
	SUNKEN: "--color-sunken",
	LINE: "--color-line",
	LINE_STRONG: "--color-line-strong",
	MINT: "--color-mint",
	MINT_SOFT: "--color-mint-soft",
	AMBER: "--color-amber",
	AMBER_SOFT: "--color-amber-soft",
	RED: "--color-red",
	RED_SOFT: "--color-red-soft",
	NAVY_SOFT: "--color-navy-soft",
	SIDEBAR_TEXT: "--color-sidebar-text",
	SIDEBAR_MUTED: "--color-sidebar-muted",
	CHART_1: "--color-chart-1",
	CHART_2: "--color-chart-2",
	CHART_3: "--color-chart-3",
	HEAT_1: "--color-heat-1",
	HEAT_2: "--color-heat-2",
};

export const CASH_SERIES: ReadonlyArray<string> = [COLOR.CHART_1, COLOR.CHART_2, COLOR.CHART_3];

export const HEAT_RAMP: ReadonlyArray<string> = [
	COLOR.HEAT_1,
	COLOR.HEAT_2,
	COLOR.CHART_3,
	COLOR.CHART_2,
	COLOR.CHART_1,
];

export const RADIUS_PX = { SM: 4, MD: 6, LG: 8 } as const;
export const SPACING_UNIT_PX = 4;

const RGB = { R: 1, G: 3, B: 5 } as const;
const HEX_PAIR = 2;
const CHANNEL = 255;

const channel = (hex: string, offset: number): number => {
	const value = Number.parseInt(hex.slice(offset, offset + HEX_PAIR), 16) / CHANNEL;
	return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
};

export const luminance = (hex: string): number =>
	0.2126 * channel(hex, RGB.R) + 0.7152 * channel(hex, RGB.G) + 0.0722 * channel(hex, RGB.B);

export const contrastRatio = (foreground: string, background: string): number => {
	const first = luminance(foreground);
	const second = luminance(background);
	return (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05);
};

export const textOn = (background: string): string =>
	contrastRatio(COLOR.SURFACE, background) >= contrastRatio(COLOR.INK, background)
		? COLOR.SURFACE
		: COLOR.INK;
