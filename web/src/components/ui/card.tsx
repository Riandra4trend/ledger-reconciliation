import type { FC, ReactElement, ReactNode } from "react";
import { cn } from "../../lib/cn";

export type TCardProps = {
	readonly title?: string;
	readonly subtitle?: string;
	readonly actions?: ReactNode;
	readonly children: ReactNode;
	readonly className?: string;
	readonly flush?: boolean;
};

export const Card: FC<TCardProps> = (props): ReactElement => (
	<section className={cn("rounded-lg border border-line bg-surface shadow-card", props.className)}>
		{props.title === undefined ? null : (
			<header className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-4 py-3">
				<div className="min-w-0">
					<h2 className="text-sm font-semibold text-ink">{props.title}</h2>
					{props.subtitle === undefined ? null : (
						<p className="mt-0.5 text-xs text-ink-muted">{props.subtitle}</p>
					)}
				</div>
				{props.actions}
			</header>
		)}
		<div className={props.flush === true ? "" : "p-4"}>{props.children}</div>
	</section>
);
