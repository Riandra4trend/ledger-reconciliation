import type { ComponentProps, FC, ReactElement, ReactNode } from "react";
import { match } from "ts-pattern";
import { cn } from "../../lib/cn";

export const BUTTON_VARIANT = {
	PRIMARY: "primary",
	SECONDARY: "secondary",
	GHOST: "ghost",
	DANGER: "danger",
} as const;
export type TButtonVariant = (typeof BUTTON_VARIANT)[keyof typeof BUTTON_VARIANT];

export const BUTTON_SIZE = {
	SM: "sm",
	MD: "md",
} as const;
export type TButtonSize = (typeof BUTTON_SIZE)[keyof typeof BUTTON_SIZE];

const NATIVE_BUTTON = "button";

export type TButtonProps = ComponentProps<"button"> & {
	readonly variant?: TButtonVariant;
	readonly size?: TButtonSize;
	readonly icon?: ReactNode;
};

const variantClass = (variant: TButtonVariant): string =>
	match(variant)
		.with(BUTTON_VARIANT.PRIMARY, (): string => "bg-ink text-white hover:bg-ink-raised disabled:bg-ink/40")
		.with(
			BUTTON_VARIANT.SECONDARY,
			(): string => "border border-line-strong bg-surface text-ink hover:bg-sunken disabled:text-ink-subtle",
		)
		.with(BUTTON_VARIANT.GHOST, (): string => "text-ink hover:bg-sunken disabled:text-ink-subtle")
		.with(BUTTON_VARIANT.DANGER, (): string => "border border-red/50 bg-surface text-red hover:bg-red-soft")
		.exhaustive();

export const Button: FC<TButtonProps> = (props): ReactElement => {
	const {
		variant = BUTTON_VARIANT.SECONDARY,
		size = BUTTON_SIZE.MD,
		icon,
		className,
		children,
		type,
		...rest
	} = props;
	return (
		<button
			type={type ?? NATIVE_BUTTON}
			className={cn(
				"inline-flex items-center justify-center gap-1.5 rounded-md font-medium whitespace-nowrap motion-safe:transition-colors",
				size === BUTTON_SIZE.SM ? "h-8 px-2.5 text-sm" : "h-9 px-3.5 text-sm",
				variantClass(variant),
				className,
			)}
			{...rest}
		>
			{icon}
			{children}
		</button>
	);
};
