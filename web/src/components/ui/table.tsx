import type { ComponentProps, FC, ReactElement } from "react";
import { cn } from "../../lib/cn";

export const Table: FC<ComponentProps<"table">> = (props): ReactElement => {
	const { className, ...rest } = props;
	return <table className={cn("w-full border-collapse text-table", className)} {...rest} />;
};

export type THeadCellProps = ComponentProps<"th"> & {
	readonly numeric?: boolean;
};

export const Th: FC<THeadCellProps> = (props): ReactElement => {
	const { className, numeric, ...rest } = props;
	return (
		<th
			scope="col"
			className={cn(
				"table-head sticky top-0 z-10 px-3 py-2 text-left whitespace-nowrap first:pl-4 last:pr-4",
				numeric === true && "text-right",
				className,
			)}
			{...rest}
		/>
	);
};

export type TCellProps = ComponentProps<"td"> & {
	readonly numeric?: boolean;
};

export const Td: FC<TCellProps> = (props): ReactElement => {
	const { className, numeric, ...rest } = props;
	return (
		<td
			className={cn(
				"border-b border-line px-3 py-2 align-top first:pl-4 last:pr-4",
				numeric === true && "num",
				className,
			)}
			{...rest}
		/>
	);
};

export type TRowProps = ComponentProps<"tr"> & {
	readonly selected?: boolean;
	readonly interactive?: boolean;
};

export const Tr: FC<TRowProps> = (props): ReactElement => {
	const { className, selected, interactive, ...rest } = props;
	return (
		<tr
			className={cn(
				interactive === true && "cursor-pointer hover:bg-paper",
				selected === true && "bg-navy-soft hover:bg-navy-soft",
				className,
			)}
			{...rest}
		/>
	);
};
