import { LINE_STATE, type TLineState } from "@lr/contracts";
import { CircleCheck, CircleDashed, CircleDot, OctagonAlert } from "lucide-react";
import type { FC, ReactElement } from "react";
import { match } from "ts-pattern";
import { cn } from "../../lib/cn";
import { LINE_STATE_LABEL } from "../../messages/labels/message";

export type TStatusBadgeProps = {
	readonly state: TLineState;
	readonly label?: string;
	readonly compact?: boolean;
};

const ICON_SIZE = 15;

export type TStateIconProps = {
	readonly state: TLineState;
};

export const StateIcon: FC<TStateIconProps> = (props): ReactElement =>
	match(props.state)
		.with(
			LINE_STATE.MATCHED,
			(): ReactElement => <CircleCheck aria-hidden size={ICON_SIZE} className="shrink-0 text-mint" />,
		)
		.with(
			LINE_STATE.SUGGESTED,
			(): ReactElement => <CircleDot aria-hidden size={ICON_SIZE} className="shrink-0 text-amber" />,
		)
		.with(
			LINE_STATE.EXCEPTION,
			(): ReactElement => <OctagonAlert aria-hidden size={ICON_SIZE} className="shrink-0 text-red" />,
		)
		.with(
			LINE_STATE.UNMATCHED,
			(): ReactElement => <CircleDashed aria-hidden size={ICON_SIZE} className="shrink-0 text-line-strong" />,
		)
		.exhaustive();

const tint = (state: TLineState): string =>
	match(state)
		.with(LINE_STATE.MATCHED, (): string => "bg-mint-soft")
		.with(LINE_STATE.SUGGESTED, (): string => "bg-amber-soft")
		.with(LINE_STATE.EXCEPTION, (): string => "bg-red-soft")
		.with(LINE_STATE.UNMATCHED, (): string => "bg-sunken")
		.exhaustive();

export const StatusBadge: FC<TStatusBadgeProps> = (props): ReactElement => (
	<span
		className={cn(
			"inline-flex items-center gap-1.5 rounded-sm text-label font-medium text-ink",
			props.compact === true ? "" : "px-1.5 py-0.5",
			props.compact === true ? "" : tint(props.state),
		)}
	>
		<StateIcon state={props.state} />
		<span>{props.label ?? LINE_STATE_LABEL[props.state]}</span>
	</span>
);
