import type { TCashPositionDay } from "@lr/contracts";
import { A } from "@mobily/ts-belt";
import { type FC, type ReactElement, useState } from "react";
import { useElementWidth } from "../../hooks/use-element-width";
import { formatCompactRupiah, formatRupiah, formatShortDate } from "../../lib/format";
import { REPORTS_MESSAGE } from "../../messages/reports/message";
import { COLOR } from "../../theme/tokens";
import { CASH_FRAME, cashLayout, type TCashBar, type TSegment, type TTick } from "./cash-layout";
import { CashTooltip } from "./cash-tooltip";

export type TCashChartProps = {
	readonly days: ReadonlyArray<TCashPositionDay>;
};

const AXIS_FONT = 11;
const DIMMED = 0.55;
const FALLBACK_WIDTH = 760;
const PERCENT = 100;

export const CashChart: FC<TCashChartProps> = (props): ReactElement => {
	const [hovered, setHovered] = useState<number | null>(null);
	const measured = useElementWidth<HTMLDivElement>(FALLBACK_WIDTH);
	const layout = cashLayout(props.days, measured.width);
	const active = hovered === null ? null : (layout.bars[hovered] ?? null);
	return (
		<div ref={measured.ref} className="relative w-full">
			<svg
				width={layout.width}
				height={CASH_FRAME.HEIGHT}
				role="img"
				aria-label={REPORTS_MESSAGE.CHART_LABEL}
				className="block max-w-full"
			>
				{A.map(
					layout.ticks,
					(tick: TTick): ReactElement => (
						<g key={tick.value}>
							<line
								x1={CASH_FRAME.LEFT}
								x2={layout.width - CASH_FRAME.RIGHT}
								y1={tick.y}
								y2={tick.y}
								stroke={COLOR.LINE}
								strokeWidth={1}
							/>
							<text
								x={CASH_FRAME.LEFT - 8}
								y={tick.y + 4}
								textAnchor="end"
								fontSize={AXIS_FONT}
								fill={COLOR.INK_MUTED}
							>
								{formatCompactRupiah(tick.value)}
							</text>
						</g>
					),
				)}
				{A.mapWithIndex(
					layout.bars,
					(index: number, bar: TCashBar): ReactElement => (
						<g key={bar.day.date} opacity={hovered === null || hovered === index ? 1 : DIMMED}>
							{A.map(
								bar.segments,
								(segment: TSegment): ReactElement => (
									<path key={segment.key} d={segment.path} fill={segment.fill} />
								),
							)}
							{bar.showLabel ? (
								<text
									x={bar.labelX}
									y={CASH_FRAME.HEIGHT - 10}
									textAnchor="middle"
									fontSize={AXIS_FONT}
									fill={COLOR.INK_MUTED}
								>
									{formatShortDate(bar.day.date)}
								</text>
							) : null}
						</g>
					),
				)}
				<line
					x1={CASH_FRAME.LEFT}
					x2={layout.width - CASH_FRAME.RIGHT}
					y1={layout.baseline}
					y2={layout.baseline}
					stroke={COLOR.LINE_STRONG}
					strokeWidth={1}
				/>
			</svg>
			<div className="absolute inset-0">
				{A.mapWithIndex(
					layout.bars,
					(index: number, bar: TCashBar): ReactElement => (
						<button
							key={bar.day.date}
							type="button"
							aria-label={REPORTS_MESSAGE.DAY_SUMMARY(
								formatShortDate(bar.day.date),
								formatRupiah(bar.day.bankLedger),
								formatRupiah(bar.day.inTransit),
								formatRupiah(bar.day.owedByProviders),
							)}
							className="absolute cursor-default rounded-sm focus-visible:outline-2 focus-visible:outline-ink"
							style={{
								left: bar.hitX,
								top: layout.plotTop,
								width: bar.hitWidth,
								height: layout.plotHeight,
							}}
							onPointerEnter={(): void => setHovered(index)}
							onPointerLeave={(): void => setHovered(null)}
							onFocus={(): void => setHovered(index)}
							onBlur={(): void => setHovered(null)}
							onClick={(): void => setHovered(index)}
						/>
					),
				)}
			</div>
			{active === null ? null : (
				<CashTooltip day={active.day} leftPercent={(active.center / layout.width) * PERCENT} />
			)}
		</div>
	);
};
