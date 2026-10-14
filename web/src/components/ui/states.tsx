import { A } from "@mobily/ts-belt";
import { CircleAlert, Inbox } from "lucide-react";
import type { FC, ReactElement } from "react";
import { EApiError } from "../../lib/api";
import { COMMON_MESSAGE, ERROR_MESSAGE, FALLBACK_ERROR } from "../../messages/common/message";
import { Button } from "./button";

export type TLoadingRowsProps = {
	readonly rows?: number;
	readonly label?: string;
};

const DEFAULT_ROWS = 6;

export const LoadingRows: FC<TLoadingRowsProps> = (props): ReactElement => (
	<div role="status" aria-live="polite" className="space-y-2 p-4">
		<span className="sr-only">{props.label ?? COMMON_MESSAGE.LOADING}</span>
		{A.map(
			A.range(1, props.rows ?? DEFAULT_ROWS),
			(row: number): ReactElement => (
				<div key={row} className="h-8 rounded-md bg-sunken motion-safe:animate-pulse" />
			),
		)}
	</div>
);

export type TEmptyStateProps = {
	readonly title?: string;
	readonly description: string;
};

export const EmptyState: FC<TEmptyStateProps> = (props): ReactElement => (
	<div className="flex flex-col items-center justify-center gap-2 px-6 py-12 text-center">
		<Inbox aria-hidden size={28} className="text-line-strong" />
		<p className="text-sm font-semibold text-ink">{props.title ?? COMMON_MESSAGE.EMPTY_TITLE}</p>
		<p className="max-w-sm text-sm text-ink-muted">{props.description}</p>
	</div>
);

export type TErrorStateProps = {
	readonly error: unknown;
	readonly onRetry?: () => void;
};

export const errorText = (error: unknown): string =>
	error instanceof EApiError ? (ERROR_MESSAGE[error.code] ?? FALLBACK_ERROR) : FALLBACK_ERROR;

export const ErrorState: FC<TErrorStateProps> = (props): ReactElement => {
	const requestId = props.error instanceof EApiError ? props.error.requestId : null;
	return (
		<div role="alert" className="flex flex-col items-center justify-center gap-2 px-6 py-12 text-center">
			<CircleAlert aria-hidden size={28} className="text-red" />
			<p className="text-sm font-semibold text-ink">{COMMON_MESSAGE.ERROR_TITLE}</p>
			<p className="max-w-sm text-sm text-ink-muted">{errorText(props.error)}</p>
			{requestId === null ? null : (
				<p className="ref text-ink-subtle">{COMMON_MESSAGE.ERROR_REFERENCE(requestId)}</p>
			)}
			{props.onRetry === undefined ? null : (
				<Button onClick={props.onRetry} className="mt-2">
					{COMMON_MESSAGE.RETRY}
				</Button>
			)}
		</div>
	);
};

export type TInlineErrorProps = {
	readonly error: unknown;
};

export const InlineError: FC<TInlineErrorProps> = (props): ReactElement => (
	<p role="alert" className="flex items-start gap-1.5 rounded-md bg-red-soft px-3 py-2 text-sm text-red">
		<CircleAlert aria-hidden size={16} className="mt-0.5 shrink-0" />
		<span>{errorText(props.error)}</span>
	</p>
);
