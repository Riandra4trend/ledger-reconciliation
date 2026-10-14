import { PAYMENT_EVENT_TYPE, PROVIDER } from "@lr/contracts";
import { z } from "zod";
import { HMAC_ALGORITHM, hmacBase64, sha256HexOf } from "../security/hmac";
import type {
	TPaymentEvent,
	TProviderAdapter,
	TSignInput,
	TVerification,
	TVerifyInput,
	TWebhookHeaders,
} from "./types";
import { parseJson, validDate, verdict } from "./verdict";

export const VA_HEADER = { TIMESTAMP: "x-timestamp", SIGNATURE: "x-signature" } as const;

export const VA_FLAG = { SUCCESS: "00", FAILED: "01" } as const;

const CURRENCY = "IDR";
const METHOD = "POST";
const WIB_OFFSET_MS = 7 * 3_600_000;
const WIB_ZONE = "+07:00";
const ISO_SECONDS = 19;
const DECIMAL_POINT = ".";

const vaPayload = z.object({
	paymentRequestId: z.string().min(1),
	virtualAccountNo: z.string().regex(/^\d{16}$/),
	trxId: z.string().min(1),
	paidAmount: z.object({ value: z.string().regex(/^\d{1,15}\.00$/), currency: z.literal(CURRENCY) }),
	trxDateTime: z.string().min(1),
	paymentFlagStatus: z.enum([VA_FLAG.SUCCESS, VA_FLAG.FAILED]),
});

const stringToSign = (path: string, rawBody: string, timestamp: string): string =>
	`${METHOD}:${path}:${sha256HexOf(rawBody).toLowerCase()}:${timestamp}`;

export const toWibTimestamp = (instant: Date): string =>
	`${new Date(instant.getTime() + WIB_OFFSET_MS).toISOString().slice(0, ISO_SECONDS)}${WIB_ZONE}`;

const verify = (input: TVerifyInput): TVerification => {
	const timestamp = input.request.headers[VA_HEADER.TIMESTAMP] ?? null;
	return verdict({
		expected:
			timestamp === null
				? null
				: hmacBase64(
						HMAC_ALGORITHM.SHA512,
						input.secret,
						stringToSign(input.request.path, input.request.rawBody, timestamp),
					),
		received: input.request.headers[VA_HEADER.SIGNATURE] ?? null,
		signedAt: timestamp === null ? null : validDate(timestamp),
		now: input.now,
		toleranceSeconds: input.toleranceSeconds,
	});
};

const parse = (rawBody: string): TPaymentEvent | null => {
	const parsed = vaPayload.safeParse(parseJson(rawBody));
	if (!parsed.success) {
		return null;
	}
	const payload = parsed.data;
	const occurredAt = validDate(payload.trxDateTime);
	return occurredAt === null
		? null
		: {
				provider: PROVIDER.VA,
				eventId: payload.paymentRequestId,
				type:
					payload.paymentFlagStatus === VA_FLAG.SUCCESS
						? PAYMENT_EVENT_TYPE.SUCCEEDED
						: PAYMENT_EVENT_TYPE.FAILED,
				orderRef: payload.trxId,
				vaNumber: payload.virtualAccountNo,
				providerTxnId: payload.paymentRequestId,
				amount: Number(payload.paidAmount.value.split(DECIMAL_POINT)[0]),
				occurredAt,
			};
};

const sign = (input: TSignInput): TWebhookHeaders => {
	const timestamp = toWibTimestamp(input.signedAt);
	return {
		[VA_HEADER.TIMESTAMP]: timestamp,
		[VA_HEADER.SIGNATURE]: hmacBase64(
			HMAC_ALGORITHM.SHA512,
			input.secret,
			stringToSign(input.path, input.rawBody, timestamp),
		),
	};
};

export const virtualAccountAdapter: TProviderAdapter = { provider: PROVIDER.VA, verify, parse, sign };
