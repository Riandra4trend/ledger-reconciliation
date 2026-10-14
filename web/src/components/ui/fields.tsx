import type { ComponentProps, FC, ReactElement } from "react";
import { cn } from "../../lib/cn";

const FIELD =
	"h-9 rounded-md border border-line-strong bg-surface px-2.5 text-sm text-ink placeholder:text-ink-subtle focus:border-ink";

export const Select: FC<ComponentProps<"select">> = (props): ReactElement => {
	const { className, ...rest } = props;
	return <select className={cn(FIELD, "pr-8", className)} {...rest} />;
};

export const Input: FC<ComponentProps<"input">> = (props): ReactElement => {
	const { className, ...rest } = props;
	return <input className={cn(FIELD, className)} {...rest} />;
};

export const TextArea: FC<ComponentProps<"textarea">> = (props): ReactElement => {
	const { className, ...rest } = props;
	return (
		<textarea
			className={cn(
				"min-h-20 w-full rounded-md border border-line-strong bg-surface px-2.5 py-2 text-sm text-ink placeholder:text-ink-subtle focus:border-ink",
				className,
			)}
			{...rest}
		/>
	);
};

export type TFieldLabelProps = ComponentProps<"label"> & {
	readonly text: string;
};

export const FieldLabel: FC<TFieldLabelProps> = (props): ReactElement => {
	const { className, text, children, ...rest } = props;
	return (
		<label className={cn("flex flex-col gap-1 text-label font-medium text-ink-muted", className)} {...rest}>
			<span>{text}</span>
			{children}
		</label>
	);
};

export type TRefProps = {
	readonly value: string;
	readonly className?: string;
};

export const Ref: FC<TRefProps> = (props): ReactElement => (
	<span className={cn("ref break-all text-ink", props.className)}>{props.value}</span>
);
