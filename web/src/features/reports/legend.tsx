import { A } from "@mobily/ts-belt";
import type { FC, ReactElement } from "react";

export const LEGEND_SHAPE = {
	BOX: "box",
	TICK: "tick",
} as const;
export type TLegendShape = (typeof LEGEND_SHAPE)[keyof typeof LEGEND_SHAPE];

export type TLegendEntry = {
	readonly label: string;
	readonly color: string;
	readonly shape?: TLegendShape;
};

export type TLegendProps = {
	readonly entries: ReadonlyArray<TLegendEntry>;
};

export const Legend: FC<TLegendProps> = (props): ReactElement => (
	<ul className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-muted">
		{A.map(
			props.entries,
			(entry: TLegendEntry): ReactElement => (
				<li key={entry.label} className="inline-flex items-center gap-1.5">
					<span
						aria-hidden
						className={entry.shape === LEGEND_SHAPE.TICK ? "h-3 w-0.5 rounded-full" : "size-2.5 rounded-sm"}
						style={{ backgroundColor: entry.color }}
					/>
					{entry.label}
				</li>
			),
		)}
	</ul>
);
