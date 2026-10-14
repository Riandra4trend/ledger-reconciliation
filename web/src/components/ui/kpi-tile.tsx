import type { FC, ReactElement, ReactNode } from "react";
import { cn } from "../../lib/cn";

export type TKpiTileProps = {
	readonly label: string;
	readonly value: string;
	readonly hint?: string;
	readonly icon?: ReactNode;
	readonly emphasis?: boolean;
};

export const KpiTile: FC<TKpiTileProps> = (props): ReactElement => (
	<div
		className={cn(
			"rounded-lg border border-line bg-surface px-4 py-3 shadow-card",
			props.emphasis === true && "border-ink/30",
		)}
	>
		<div className="flex items-center gap-1.5 text-label font-medium text-ink-muted">
			{props.icon}
			<span>{props.label}</span>
		</div>
		<div className="mt-1.5 text-xl font-semibold tracking-tight text-ink">{props.value}</div>
		{props.hint === undefined ? null : <div className="mt-0.5 text-xs text-ink-muted">{props.hint}</div>}
	</div>
);
