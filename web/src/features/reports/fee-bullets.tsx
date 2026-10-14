import type { TFeeRow } from "@lr/contracts";
import { A } from "@mobily/ts-belt";
import type { FC, ReactElement } from "react";
import { useElementWidth } from "../../hooks/use-element-width";
import { formatBasisPoints } from "../../lib/format";
import { CHANNEL_LABEL } from "../../messages/labels/message";
import { REPORTS_MESSAGE } from "../../messages/reports/message";
import { COLOR } from "../../theme/tokens";
import { niceMax, scaleLinear } from "./scale";

export type TFeeBulletsProps = {
	readonly rows: ReadonlyArray<TFeeRow>;
};

const ROW_HEIGHT = 36;
const LABEL_W = 112;
const VALUE_W = 56;
const BAR_H = 12;
const TICK_H = 20;
const FONT = 12;
const FALLBACK_WIDTH = 480;
const MIN_WIDTH = 280;
const BASIS = 10_000;

export const contractBasisPoints = (row: TFeeRow): number =>
	row.settledGross === 0
		? row.contractBasisPoints
		: Math.round((row.contractedFees * BASIS) / row.settledGross);

export const FeeBullets: FC<TFeeBulletsProps> = (props): ReactElement => {
	const measured = useElementWidth<HTMLDivElement>(FALLBACK_WIDTH);
	const width = Math.max(MIN_WIDTH, measured.width);
	const plotWidth = width - LABEL_W - VALUE_W;
	const max = niceMax(
		A.reduce(props.rows, 0, (top: number, row: TFeeRow): number =>
			Math.max(top, row.effectiveBasisPoints, contractBasisPoints(row)),
		),
	);
	const x = scaleLinear(max, plotWidth);
	return (
		<div ref={measured.ref} className="w-full">
			<svg
				width={width}
				height={ROW_HEIGHT * A.length(props.rows)}
				role="img"
				aria-label={REPORTS_MESSAGE.FEES_CHART_LABEL}
				className="block max-w-full"
			>
				{A.mapWithIndex(props.rows, (index: number, row: TFeeRow): ReactElement => {
					const middle = index * ROW_HEIGHT + ROW_HEIGHT / 2;
					return (
						<g key={row.provider}>
							<text x={0} y={middle + 4} fontSize={FONT} fill={COLOR.INK}>
								{CHANNEL_LABEL[row.channel]}
							</text>
							<rect
								x={LABEL_W}
								y={middle - BAR_H / 2}
								width={plotWidth}
								height={BAR_H}
								rx={4}
								fill={COLOR.NAVY_SOFT}
							/>
							<rect
								x={LABEL_W}
								y={middle - BAR_H / 2}
								width={Math.max(2, x(row.effectiveBasisPoints))}
								height={BAR_H}
								rx={4}
								fill={COLOR.CHART_2}
							/>
							<rect
								x={LABEL_W + x(contractBasisPoints(row)) - 1}
								y={middle - TICK_H / 2}
								width={2}
								height={TICK_H}
								rx={1}
								fill={COLOR.INK}
							/>
							<text
								x={width}
								y={middle + 4}
								textAnchor="end"
								fontSize={FONT}
								fontWeight={600}
								fill={COLOR.INK}
							>
								{formatBasisPoints(row.effectiveBasisPoints)}
							</text>
						</g>
					);
				})}
			</svg>
		</div>
	);
};
