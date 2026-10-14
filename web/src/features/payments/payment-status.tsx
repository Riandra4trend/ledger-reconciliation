import { PAYMENT_STATUS, type TPaymentStatus } from "@lr/contracts";
import { CircleCheck, CircleDashed, CircleDot, CircleSlash, Undo2 } from "lucide-react";
import type { FC, ReactElement } from "react";
import { match } from "ts-pattern";
import { PAYMENT_STATUS_LABEL } from "../../messages/labels/message";

export type TPaymentStatusProps = {
	readonly status: TPaymentStatus;
};

const SIZE = 15;

const StatusIcon: FC<TPaymentStatusProps> = (props): ReactElement =>
	match(props.status)
		.with(
			PAYMENT_STATUS.PAID,
			(): ReactElement => <CircleCheck aria-hidden size={SIZE} className="text-mint" />,
		)
		.with(
			PAYMENT_STATUS.PARTIALLY_PAID,
			(): ReactElement => <CircleDot aria-hidden size={SIZE} className="text-amber" />,
		)
		.with(
			PAYMENT_STATUS.PENDING,
			(): ReactElement => <CircleDashed aria-hidden size={SIZE} className="text-line-strong" />,
		)
		.with(
			PAYMENT_STATUS.REFUNDED,
			(): ReactElement => <Undo2 aria-hidden size={SIZE} className="text-ink-subtle" />,
		)
		.with(
			PAYMENT_STATUS.EXPIRED,
			PAYMENT_STATUS.FAILED,
			(): ReactElement => <CircleSlash aria-hidden size={SIZE} className="text-ink-subtle" />,
		)
		.exhaustive();

export const PaymentStatus: FC<TPaymentStatusProps> = (props): ReactElement => (
	<span className="inline-flex items-center gap-1.5 text-label font-medium text-ink">
		<StatusIcon status={props.status} />
		{PAYMENT_STATUS_LABEL[props.status]}
	</span>
);
