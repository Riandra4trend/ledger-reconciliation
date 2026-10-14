import { A } from "@mobily/ts-belt";
import type { FC, ReactElement, ReactNode } from "react";
import { cn } from "../../lib/cn";

export type TSegment = {
	readonly value: string;
	readonly label: string;
	readonly count?: number;
	readonly icon?: ReactNode;
};

export type TSegmentedProps = {
	readonly label: string;
	readonly segments: ReadonlyArray<TSegment>;
	readonly value: string;
	readonly onChange: (value: string) => void;
};

export const Segmented: FC<TSegmentedProps> = (props): ReactElement => (
	<div
		role="tablist"
		aria-label={props.label}
		className="flex max-w-full gap-1 overflow-x-auto rounded-lg bg-sunken p-1"
	>
		{A.map(props.segments, (segment: TSegment): ReactElement => {
			const active = segment.value === props.value;
			return (
				<button
					key={segment.value}
					type="button"
					role="tab"
					aria-selected={active}
					onClick={(): void => props.onChange(segment.value)}
					className={cn(
						"inline-flex shrink-0 items-center gap-1.5 rounded-md px-2.5 py-1.5 text-sm font-medium motion-safe:transition-colors",
						active ? "bg-surface text-ink shadow-card" : "text-ink-muted hover:text-ink",
					)}
				>
					{segment.icon}
					<span>{segment.label}</span>
					{segment.count === undefined ? null : (
						<span
							className={cn(
								"num rounded-sm px-1 text-label",
								active ? "bg-navy-soft text-ink" : "text-ink-muted",
							)}
						>
							{segment.count}
						</span>
					)}
				</button>
			);
		})}
	</div>
);
