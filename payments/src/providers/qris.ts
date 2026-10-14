import { PAYMENT_EVENT_TYPE, PROVIDER, type TPaymentEventType } from "@lr/contracts";
import { z } from "zod";
import { HMAC_ALGORITHM, hmacHex } from "../security/hmac";
import type {
	TPaymentEvent,
	TProviderAdapter,
	TSignInput,
	TVerification,
	TVerifyInput,
	TWebhookHeaders,
} from "./types";
import { parseJson, validDate, verdict } from "./verdict";

export const QRIS_HEADER = { SIGNATURE: "x-qris-signature" } as const;

export const QRIS_EVENT = {
	COMPLETED: "qris.payment.completed",
	EXPIRED: "qris.payment.expired",
	REFUNDED: "qris.refund.completed",
} as const;

const EVENT_TYPE: Readonly<Record<string, TPaymentEventType>> = {
	[QRIS_EVENT.COMPLETED]: PAYMENT_EVENT_TYPE.SUCCEEDED,
	[QRIS_EVENT.EXPIRED]: PAYMENT_EVENT_TYPE.EXPIRED,
	[QRIS_EVENT.REFUNDED]: PAYMENT_EVENT_TYPE.REFUNDED,
};

const CURRENCY = "IDR";
const SIGNATURE_PATTERN = /^t=(\d{1,12}),v1=([0-9a-f]{64})$/;
const SECOND_MS = 1_000;

const qrisPayload = z.object({
	id: z.string().min(1),
	type: z.enum([QRIS_EVENT.COMPLETED, QRIS_EVENT.EXPIRED, QRIS_EVENT.REFUNDED]),
	created: z.string().min(1),
	data: z.object({
		merchant_ref: z.string().min(1),
		transaction_id: z.string().min(1),
		refund_id: z.string().min(1).optional(),
		amount: z.number().int().positive(),
		currency: z.literal(CURRENCY),
		paid_at: z.string().optional(),
	}),
});

const signedMessage = (unixSeconds: string, rawBody: string): string => `${unixSeconds}.${rawBody}`;

const verify = (input: TVerifyInput): TVerification => {
	const header = SIGNATURE_PATTERN.exec(input.request.headers[QRIS_HEADER.SIGNATURE] ?? "");
	const unixSeconds = header?.[1] ?? null;
	return verdict({
		expected:
			unixSeconds === null
				? null
				: hmacHex(HMAC_ALGORITHM.SHA256, input.secret, signedMessage(unixSeconds, input.request.rawBody)),
		received: header?.[2] ?? null,
		signedAt: unixSeconds === null ? null : new Date(Number(unixSeconds) * SECOND_MS),
		now: input.now,
		toleranceSeconds: input.toleranceSeconds,
	});
};

const parse = (rawBody: string): TPaymentEvent | null => {
	const parsed = qrisPayload.safeParse(parseJson(rawBody));
	if (!parsed.success) {
		return null;
	}
	const payload = parsed.data;
	const occurredAt = validDate(payload.data.paid_at ?? payload.created);
	const type = EVENT_TYPE[payload.type];
	return occurredAt === null || type === undefined
		? null
		: {
				provider: PROVIDER.QRIS,
				eventId: payload.id,
				type,
				orderRef: payload.data.merchant_ref,
				vaNumber: null,
				providerTxnId: payload.data.refund_id ?? payload.data.transaction_id,
				amount: payload.data.amount,
				occurredAt,
			};
};

const sign = (input: TSignInput): TWebhookHeaders => {
	const unixSeconds = String(Math.floor(input.signedAt.getTime() / SECOND_MS));
	const signature = hmacHex(HMAC_ALGORITHM.SHA256, input.secret, signedMessage(unixSeconds, input.rawBody));
	return { [QRIS_HEADER.SIGNATURE]: `t=${unixSeconds},v1=${signature}` };
};

export const qrisAdapter: TProviderAdapter = { provider: PROVIDER.QRIS, verify, parse, sign };
