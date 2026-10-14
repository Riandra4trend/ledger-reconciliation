import { PROVIDER, type TProvider } from "@lr/contracts";
import { EWALLET_EVENT, QRIS_EVENT, toWibTimestamp, VA_FLAG } from "@lr/payments";
import { match } from "ts-pattern";
import type { TMoneyEvent, TPlannedPayment } from "./plan-types";

export const BODY_KIND = {
	PAID: "paid",
	EXPIRED: "expired",
	REFUNDED: "refunded",
} as const;
export type TBodyKind = (typeof BODY_KIND)[keyof typeof BODY_KIND];

const CURRENCY = "IDR";
const WHOLE = ".00";
const EVENT_PREFIX = { QRIS: "evt_q_", EWALLET: "evt_e_", EXPIRED: "exp_" } as const;

const qris = (plan: TPlannedPayment, kind: TBodyKind, event: TMoneyEvent): string =>
	JSON.stringify({
		id: `${EVENT_PREFIX.QRIS}${kind === BODY_KIND.EXPIRED ? EVENT_PREFIX.EXPIRED : ""}${event.txnId}`,
		type: match(kind)
			.with(BODY_KIND.PAID, (): string => QRIS_EVENT.COMPLETED)
			.with(BODY_KIND.EXPIRED, (): string => QRIS_EVENT.EXPIRED)
			.with(BODY_KIND.REFUNDED, (): string => QRIS_EVENT.REFUNDED)
			.exhaustive(),
		created: event.at.toISOString(),
		data: {
			merchant_ref: plan.orderRef,
			transaction_id: plan.captures[0]?.txnId ?? event.txnId,
			...(kind === BODY_KIND.REFUNDED ? { refund_id: event.txnId } : {}),
			amount: event.amount,
			currency: CURRENCY,
			paid_at: event.at.toISOString(),
		},
	});

const ewallet = (plan: TPlannedPayment, kind: TBodyKind, event: TMoneyEvent): string =>
	JSON.stringify({
		id: `${EVENT_PREFIX.EWALLET}${kind === BODY_KIND.EXPIRED ? EVENT_PREFIX.EXPIRED : ""}${event.txnId}`,
		event: match(kind)
			.with(BODY_KIND.PAID, (): string => EWALLET_EVENT.CHARGE_SUCCEEDED)
			.with(BODY_KIND.EXPIRED, (): string => EWALLET_EVENT.CHARGE_EXPIRED)
			.with(BODY_KIND.REFUNDED, (): string => EWALLET_EVENT.REFUND_SUCCEEDED)
			.exhaustive(),
		created: event.at.toISOString(),
		data: { id: event.txnId, reference_id: plan.orderRef, amount: event.amount },
	});

const virtualAccount = (plan: TPlannedPayment, event: TMoneyEvent): string =>
	JSON.stringify({
		paymentRequestId: event.txnId,
		virtualAccountNo: plan.vaNumber ?? "",
		trxId: plan.orderRef,
		paidAmount: { value: `${event.amount}${WHOLE}`, currency: CURRENCY },
		trxDateTime: toWibTimestamp(event.at),
		paymentFlagStatus: VA_FLAG.SUCCESS,
	});

export const renderBody = (plan: TPlannedPayment, kind: TBodyKind, event: TMoneyEvent): string =>
	match<TProvider, string>(plan.provider)
		.with(PROVIDER.QRIS, (): string => qris(plan, kind, event))
		.with(PROVIDER.EWALLET, (): string => ewallet(plan, kind, event))
		.with(PROVIDER.VA, (): string => virtualAccount(plan, event))
		.exhaustive();
