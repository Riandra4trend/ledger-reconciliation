import type { TWorkbenchSummary } from "@lr/contracts";
import { CircleCheck, CircleDot, Landmark, OctagonAlert, Wallet } from "lucide-react";
import type { FC, ReactElement } from "react";
import { KpiTile } from "../../components/ui/kpi-tile";
import { formatNumber, formatRupiah } from "../../lib/format";
import { WORKBENCH_MESSAGE } from "../../messages/workbench/message";

export type TWorkbenchKpisProps = {
	readonly summary: TWorkbenchSummary;
};

const PERCENT = 100;

export const WorkbenchKpis: FC<TWorkbenchKpisProps> = (props): ReactElement => {
	const share =
		props.summary.lines === 0 ? 0 : Math.round((props.summary.matched / props.summary.lines) * PERCENT);
	return (
		<div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
			<KpiTile
				label={WORKBENCH_MESSAGE.KPI_LINES}
				value={formatNumber(props.summary.lines)}
				icon={<Landmark aria-hidden size={14} className="text-ink-subtle" />}
			/>
			<KpiTile
				label={WORKBENCH_MESSAGE.KPI_MATCHED}
				value={formatNumber(props.summary.matched)}
				hint={WORKBENCH_MESSAGE.KPI_MATCHED_HINT(share)}
				icon={<CircleCheck aria-hidden size={14} className="text-mint" />}
			/>
			<KpiTile
				label={WORKBENCH_MESSAGE.KPI_SUGGESTED}
				value={formatNumber(props.summary.suggested)}
				hint={WORKBENCH_MESSAGE.KPI_SUGGESTED_HINT}
				icon={<CircleDot aria-hidden size={14} className="text-amber" />}
			/>
			<KpiTile
				label={WORKBENCH_MESSAGE.KPI_EXCEPTIONS}
				value={formatNumber(props.summary.exceptions)}
				hint={WORKBENCH_MESSAGE.KPI_EXCEPTIONS_HINT}
				icon={<OctagonAlert aria-hidden size={14} className="text-red" />}
			/>
			<KpiTile
				label={WORKBENCH_MESSAGE.KPI_OPEN}
				value={formatRupiah(props.summary.openAmount)}
				hint={WORKBENCH_MESSAGE.KPI_OPEN_HINT(props.summary.openItems)}
				icon={<Wallet aria-hidden size={14} className="text-ink-subtle" />}
			/>
		</div>
	);
};
