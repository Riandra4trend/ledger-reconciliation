import {
	type TDeliveryWire,
	type TJournalSummaryWire,
	type TPaymentDetailWire,
	type TPaymentEventWire,
	TRANSITION_OUTCOME,
} from "@lr/contracts";
import { A } from "@mobily/ts-belt";
import { ArrowRight, CircleCheck, CircleDot, Clock3, Copy } from "lucide-react";
import type { FC, ReactElement } from "react";
import { Link } from "react-router";
import { match } from "ts-pattern";
import { journalLink } from "../../app/routes";
import { Amount } from "../../components/ui/amount";
import { Card } from "../../components/ui/card";
import { EmptyState } from "../../components/ui/states";
import { formatDateTime, formatRupiah } from "../../lib/format";
import { EVENT_TYPE_LABEL, OUTCOME_LABEL } from "../../messages/labels/events";
import { PAYMENT_STATUS_LABEL, PROVIDER_LABEL } from "../../messages/labels/message";
import { PAYMENTS_MESSAGE } from "../../messages/payments/message";
import { PaymentStatus } from "./payment-status";

export type TPaymentDetailProps = {
	readonly detail: TPaymentDetailWire | null;
};

const SECTION = "text-label font-semibold tracking-wide text-ink-muted uppercase";

const outcomeIcon = (event: TPaymentEventWire): ReactElement =>
	match(event.outcome)
		.with(
			TRANSITION_OUTCOME.APPLIED,
			(): ReactElement => <CircleCheck aria-hidden size={15} className="text-mint" />,
		)
		.with(
			TRANSITION_OUTCOME.DEFERRED,
			(): ReactElement => <Clock3 aria-hidden size={15} className="text-amber" />,
		)
		.otherwise((): ReactElement => <CircleDot aria-hidden size={15} className="text-ink-subtle" />);

export const PaymentDetail: FC<TPaymentDetailProps> = (props): ReactElement => {
	const detail = props.detail;
	if (detail === null) {
		return (
			<Card>
				<EmptyState title={PAYMENTS_MESSAGE.DETAIL_EMPTY_TITLE} description={PAYMENTS_MESSAGE.DETAIL_EMPTY} />
			</Card>
		);
	}
	const intent = detail.intent;
	return (
		<Card
			title={intent.orderRef}
			subtitle={PROVIDER_LABEL[intent.provider]}
			actions={<PaymentStatus status={intent.status} />}
		>
			<div className="space-y-5">
				<div className="flex flex-wrap items-end justify-between gap-3">
					<div className="space-y-0.5 text-sm text-ink-muted">
						<p>{PAYMENTS_MESSAGE.PAID_OF(formatRupiah(intent.amountPaid), formatRupiah(intent.amount))}</p>
						{intent.amountRefunded === 0 ? null : (
							<p>{PAYMENTS_MESSAGE.REFUNDED(formatRupiah(intent.amountRefunded))}</p>
						)}
						{intent.vaNumber === null ? null : (
							<p>
								{PAYMENTS_MESSAGE.VA} <span className="ref">{intent.vaNumber}</span>
							</p>
						)}
					</div>
					<Amount value={intent.amount} className="text-lg font-semibold" />
				</div>
				<div>
					<h3 className={SECTION}>{PAYMENTS_MESSAGE.TIMELINE}</h3>
					<ol className="mt-2 space-y-2 border-l border-line pl-4">
						{A.map(
							detail.events,
							(event: TPaymentEventWire): ReactElement => (
								<li key={event.id} className="relative">
									<span className="absolute top-0.5 -left-[1.4rem] bg-surface">{outcomeIcon(event)}</span>
									<p className="text-sm font-medium text-ink">
										{EVENT_TYPE_LABEL[event.eventType]}
										{event.amount === null ? null : (
											<span className="num ml-2 text-ink-muted">{formatRupiah(event.amount)}</span>
										)}
									</p>
									<p className="flex flex-wrap items-center gap-1 text-xs text-ink-muted">
										{PAYMENT_STATUS_LABEL[event.fromStatus]}
										<ArrowRight aria-hidden size={12} />
										{PAYMENTS_MESSAGE.WITH_OUTCOME(
											PAYMENT_STATUS_LABEL[event.toStatus],
											OUTCOME_LABEL[event.outcome],
										)}
									</p>
									<p className="text-label text-ink-subtle">{formatDateTime(event.occurredAt)}</p>
								</li>
							),
						)}
					</ol>
				</div>
				<div>
					<h3 className={SECTION}>{PAYMENTS_MESSAGE.DELIVERIES}</h3>
					<ul className="mt-2 divide-y divide-line rounded-md border border-line">
						{A.map(
							detail.deliveries,
							(delivery: TDeliveryWire): ReactElement => (
								<li
									key={delivery.id}
									className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs"
								>
									<span className="ref text-ink">{delivery.eventId}</span>
									<span className="inline-flex items-center gap-1 text-ink-muted">
										{delivery.attempts > 1 ? <Copy aria-hidden size={12} /> : null}
										{PAYMENTS_MESSAGE.WITH_OUTCOME(
											PAYMENTS_MESSAGE.ATTEMPTS(delivery.attempts),
											OUTCOME_LABEL[delivery.outcome],
										)}
									</span>
								</li>
							),
						)}
					</ul>
				</div>
				<div>
					<h3 className={SECTION}>{PAYMENTS_MESSAGE.JOURNALS}</h3>
					{A.isEmpty(detail.journals) ? (
						<p className="mt-2 text-sm text-ink-muted">{PAYMENTS_MESSAGE.NO_JOURNALS}</p>
					) : (
						<ul className="mt-2 space-y-1">
							{A.map(
								detail.journals,
								(journal: TJournalSummaryWire): ReactElement => (
									<li key={journal.id} className="flex items-center justify-between gap-3 text-sm">
										<Link
											to={journalLink(journal.id)}
											className="ref shrink-0 whitespace-nowrap underline underline-offset-4"
										>
											{journal.number}
										</Link>
										<span className="truncate text-ink-muted">{journal.description}</span>
										<Amount value={journal.total} />
									</li>
								),
							)}
						</ul>
					)}
				</div>
			</div>
		</Card>
	);
};
