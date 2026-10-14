import type { TCashPositionDay } from "@lr/contracts";
import { A } from "@mobily/ts-belt";
import { CASH_SERIES } from "../../theme/tokens";
import { niceMax, scaleLinear, ticks } from "./scale";

export const CASH_FRAME = {
	HEIGHT: 280,
	TOP: 12,
	RIGHT: 8,
	BOTTOM: 30,
	LEFT: 68,
	MIN_WIDTH: 320,
} as const;

const PLOT_H = CASH_FRAME.HEIGHT - CASH_FRAME.TOP - CASH_FRAME.BOTTOM;
const BASELINE = CASH_FRAME.TOP + PLOT_H;
const MAX_BAR = 24;
const BAR_SHARE = 0.6;
const GAP = 2;
const RADIUS = 4;
const MIN_LABEL_BAND = 44;

export type TSegment = {
	readonly key: number;
	readonly path: string;
	readonly fill: string;
};

export type TCashBar = {
	readonly day: TCashPositionDay;
	readonly segments: ReadonlyArray<TSegment>;
	readonly labelX: number;
	readonly showLabel: boolean;
	readonly hitX: number;
	readonly hitWidth: number;
	readonly center: number;
};

export type TTick = {
	readonly value: number;
	readonly y: number;
};

export type TCashLayout = {
	readonly width: number;
	readonly bars: ReadonlyArray<TCashBar>;
	readonly ticks: ReadonlyArray<TTick>;
	readonly plotTop: number;
	readonly plotHeight: number;
	readonly baseline: number;
};

export const segmentsOf = (day: TCashPositionDay): ReadonlyArray<number> => [
	Math.max(0, day.bankLedger),
	Math.max(0, day.inTransit),
	Math.max(0, day.owedByProviders),
];

const sum = (values: ReadonlyArray<number>): number =>
	A.reduce(values, 0, (total: number, value: number): number => total + value);

const rectPath = (x: number, y: number, width: number, height: number, rounded: boolean): string => {
	const r = rounded ? Math.min(RADIUS, height, width / 2) : 0;
	return `M${x},${y + height}V${y + r}Q${x},${y} ${x + r},${y}H${x + width - r}Q${x + width},${y} ${x + width},${y + r}V${y + height}Z`;
};

type TIndexedValue = {
	readonly index: number;
	readonly value: number;
};

const barSegments = (
	values: ReadonlyArray<number>,
	x: number,
	width: number,
	scale: (value: number) => number,
): ReadonlyArray<TSegment> => {
	const top = A.reduceWithIndex(values, -1, (last: number, value: number, index: number): number =>
		value > 0 ? index : last,
	);
	return A.filterMap(
		A.mapWithIndex(values, (index: number, value: number): TIndexedValue => ({ index, value })),
		(entry: TIndexedValue): TSegment | undefined => {
			const below = sum(A.take(values, entry.index));
			const height = scale(entry.value) - (entry.index === 0 ? 0 : GAP);
			return entry.value <= 0 || height <= 0
				? undefined
				: {
						key: entry.index,
						path: rectPath(
							x,
							BASELINE - scale(below) - scale(entry.value),
							width,
							height,
							entry.index === top,
						),
						fill: CASH_SERIES[entry.index] ?? CASH_SERIES[0] ?? "",
					};
		},
	);
};

export const cashLayout = (days: ReadonlyArray<TCashPositionDay>, measuredWidth: number): TCashLayout => {
	const width = Math.max(CASH_FRAME.MIN_WIDTH, measuredWidth);
	const plotWidth = width - CASH_FRAME.LEFT - CASH_FRAME.RIGHT;
	const max = niceMax(
		A.reduce(days, 0, (top: number, day: TCashPositionDay): number => Math.max(top, sum(segmentsOf(day)))),
	);
	const scale = scaleLinear(max, PLOT_H);
	const band = plotWidth / Math.max(1, A.length(days));
	const barWidth = Math.min(MAX_BAR, band * BAR_SHARE);
	const labelEvery = Math.max(1, Math.ceil(MIN_LABEL_BAND / band));
	return {
		width,
		ticks: A.map(ticks(max), (value: number): TTick => ({ value, y: BASELINE - scale(value) })),
		plotTop: CASH_FRAME.TOP,
		plotHeight: PLOT_H,
		baseline: BASELINE,
		bars: A.mapWithIndex(days, (index: number, day: TCashPositionDay): TCashBar => {
			const x = CASH_FRAME.LEFT + index * band + (band - barWidth) / 2;
			return {
				day,
				segments: barSegments(segmentsOf(day), x, barWidth, scale),
				labelX: x + barWidth / 2,
				showLabel: index % labelEvery === 0,
				hitX: CASH_FRAME.LEFT + index * band,
				hitWidth: band,
				center: CASH_FRAME.LEFT + (index + 0.5) * band,
			};
		}),
	};
};
