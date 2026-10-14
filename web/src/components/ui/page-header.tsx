import type { FC, ReactElement, ReactNode } from "react";

export type TPageHeaderProps = {
	readonly title: string;
	readonly description: string;
	readonly actions?: ReactNode;
};

export const PageHeader: FC<TPageHeaderProps> = (props): ReactElement => (
	<header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
		<div className="min-w-0">
			<h1 className="text-xl font-semibold tracking-tight text-ink sm:text-2xl">{props.title}</h1>
			<p className="mt-1 max-w-3xl text-sm text-ink-muted">{props.description}</p>
		</div>
		{props.actions === undefined ? null : (
			<div className="flex flex-wrap items-center gap-2">{props.actions}</div>
		)}
	</header>
);
