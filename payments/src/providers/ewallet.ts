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

export const EWALLET_HEADER = { TIMESTAMP: "x-dompet-timestamp", SIGNATURE: "x-dompet-signature" } as const;

export const EWALLET_EVENT = {
	CHARGE_SUCCEEDED: "charge.succeeded",
	CHARGE_FAILED: "charge.failed",
	CHARGE_EXPIRED: "charge.expired",
	REFUND_SUCCEEDED: "refund.succeeded",
} as const;

const EVENT_TYPE: Readonly<Record<string, TPaymentEventType>> = {
	[EWALLET_EVENT.CHARGE_SUCCEEDED]: PAYMENT_EVENT_TYPE.SUCCEEDED,
	[EWALLET_EVENT.CHARGE_FAILED]: PAYMENT_EVENT_TYPE.FAILED,
	[EWALLET_EVENT.CHARGE_EXPIRED]: PAYMENT_EVENT_TYPE.EXPIRED,
	[EWALLET_EVENT.REFUND_SUCCEEDED]: PAYMENT_EVENT_TYPE.REFUNDED,
};

const SIGNATURE_PREFIX = "v1=";
const TIMESTAMP_PATTERN = /^\d{13}$/;

const ewalletPayload = z.object({
	id: z.string().min(1),
	event: z.enum([
		EWALLET_EVENT.CHARGE_SUCCEEDED,
		EWALLET_EVENT.CHARGE_FAILED,
		EWALLET_EVENT.CHARGE_EXPIRED,
		EWALLET_EVENT.REFUND_SUCCEEDED,
	]),
	created: z.string().min(1),
	data: z.object({
		id: z.string().min(1),
		reference_id: z.string().min(1),
		amount: z.number().int().positive(),
	}),
});

const signedMessage = (timestamp: string, rawBody: string): string => `${timestamp}.${rawBody}`;

const verify = (input: TVerifyInput): TVerification => {
	const timestamp = input.request.headers[EWALLET_HEADER.TIMESTAMP] ?? "";
	const present = TIMESTAMP_PATTERN.test(timestamp);
	const header = input.request.headers[EWALLET_HEADER.SIGNATURE] ?? "";
	return verdict({
		expected: present
			? `${SIGNATURE_PREFIX}${hmacHex(HMAC_ALGORITHM.SHA256, input.secret, signedMessage(timestamp, input.request.rawBody))}`
			: null,
		received: header.length === 0 ? null : header,
		signedAt: present ? new Date(Number(timestamp)) : null,
		now: input.now,
		toleranceSeconds: input.toleranceSeconds,
	});
};

const parse = (rawBody: string): TPaymentEvent | null => {
	const parsed = ewalletPayload.safeParse(parseJson(rawBody));
	if (!parsed.success) {
		return null;
	}
	const payload = parsed.data;
	const occurredAt = validDate(payload.created);
	const type = EVENT_TYPE[payload.event];
	return occurredAt === null || type === undefined
		? null
		: {
				provider: PROVIDER.EWALLET,
				eventId: payload.id,
				type,
				orderRef: payload.data.reference_id,
				vaNumber: null,
				providerTxnId: payload.data.id,
				amount: payload.data.amount,
				occurredAt,
			};
};

const sign = (input: TSignInput): TWebhookHeaders => {
	const timestamp = String(input.signedAt.getTime());
	return {
		[EWALLET_HEADER.TIMESTAMP]: timestamp,
		[EWALLET_HEADER.SIGNATURE]: `${SIGNATURE_PREFIX}${hmacHex(HMAC_ALGORITHM.SHA256, input.secret, signedMessage(timestamp, input.rawBody))}`,
	};
};

export const ewalletAdapter: TProviderAdapter = { provider: PROVIDER.EWALLET, verify, parse, sign };
