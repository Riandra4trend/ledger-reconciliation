import type { FC, ReactElement } from "react";
import { match, P } from "ts-pattern";
import { cn } from "../../lib/cn";
import { formatRupiah, formatSignedRupiah } from "../../lib/format";

export type TAmountProps = {
	readonly value: number | null;
	readonly signed?: boolean;
	readonly strong?: boolean;
	readonly muted?: boolean;
	readonly className?: string;
};

const EMPTY = "-";

const text = (value: number | null, signed: boolean): string =>
	match({ value, signed })
		.with({ value: P.nullish }, (): string => EMPTY)
		.with({ value: P.number, signed: true }, (entry): string => formatSignedRupiah(entry.value))
		.with({ value: P.number }, (entry): string => formatRupiah(entry.value))
		.exhaustive();

export const Amount: FC<TAmountProps> = (props): ReactElement => (
	<span
		className={cn(
			"num inline-block",
			props.strong === true && "font-semibold",
			props.muted === true && "text-ink-muted",
			props.className,
		)}
	>
		{text(props.value, props.signed === true)}
	</span>
);
