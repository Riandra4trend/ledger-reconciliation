import type { TCashPositionDay } from "@lr/contracts";
import { A } from "@mobily/ts-belt";
import type { FC, ReactElement } from "react";
import { formatDate, formatRupiah } from "../../lib/format";
import { COMMON_MESSAGE } from "../../messages/common/message";
import { REPORTS_MESSAGE } from "../../messages/reports/message";
import { CASH_SERIES, COLOR } from "../../theme/tokens";

export type TCashTooltipProps = {
	readonly day: TCashPositionDay;
	readonly leftPercent: number;
};

type TRow = {
	readonly label: string;
	readonly value: number | null;
	readonly color: string | null;
};

const MIN_PERCENT = 18;
const MAX_PERCENT = 82;

export const tooltipRows = (day: TCashPositionDay): ReadonlyArray<TRow> => [
	{ label: REPORTS_MESSAGE.SERIES_BANK, value: day.bankLedger, color: CASH_SERIES[0] ?? null },
	{ label: REPORTS_MESSAGE.SERIES_TRANSIT, value: day.inTransit, color: CASH_SERIES[1] ?? null },
	{ label: REPORTS_MESSAGE.SERIES_OWED, value: day.owedByProviders, color: CASH_SERIES[2] ?? null },
	{ label: REPORTS_MESSAGE.TOTAL, value: day.total, color: null },
	{ label: REPORTS_MESSAGE.STATEMENT, value: day.bankStatement, color: null },
	{ label: REPORTS_MESSAGE.UNRECONCILED, value: day.unreconciled, color: null },
];

export const CashTooltip: FC<TCashTooltipProps> = (props): ReactElement => (
	<div
		role="tooltip"
		className="pointer-events-none absolute top-2 z-10 w-64 -translate-x-1/2 rounded-md border border-line bg-surface px-3 py-2 shadow-panel"
		style={{ left: `${Math.min(MAX_PERCENT, Math.max(MIN_PERCENT, props.leftPercent))}%` }}
	>
		<p className="mb-1 text-label font-semibold text-ink">{formatDate(props.day.date)}</p>
		<dl className="space-y-0.5">
			{A.map(
				tooltipRows(props.day),
				(row: TRow): ReactElement => (
					<div key={row.label} className="flex items-center justify-between gap-3 text-xs">
						<dt className="flex items-center gap-1.5 text-ink-muted">
							{row.color === null ? (
								<span className="w-3" />
							) : (
								<span className="h-0.5 w-3 rounded-full" style={{ backgroundColor: row.color }} />
							)}
							{row.label}
						</dt>
						<dd className="num font-semibold" style={{ color: COLOR.INK }}>
							{row.value === null ? COMMON_MESSAGE.NONE : formatRupiah(row.value)}
						</dd>
					</div>
				),
			)}
		</dl>
	</div>
);
