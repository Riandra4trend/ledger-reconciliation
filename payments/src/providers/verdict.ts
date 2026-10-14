import { type TWebhookRejection, WEBHOOK_REJECTION } from "@lr/contracts";
import { match } from "ts-pattern";
import { constantTimeEqual, withinTolerance } from "../security/hmac";
import type { TVerification } from "./types";

export type TSignatureCheck = {
	readonly expected: string | null;
	readonly received: string | null;
	readonly signedAt: Date | null;
	readonly now: Date;
	readonly toleranceSeconds: number;
};

type TPresentCheck = {
	readonly expected: string;
	readonly received: string;
	readonly signedAt: Date;
	readonly now: Date;
	readonly toleranceSeconds: number;
};

const isPresent = (check: TSignatureCheck): check is TPresentCheck =>
	check.expected !== null && check.received !== null && check.signedAt !== null;

const rejected = (reason: TWebhookRejection): TVerification => ({ ok: false, reason });

export const verdict = (check: TSignatureCheck): TVerification =>
	!isPresent(check)
		? rejected(WEBHOOK_REJECTION.SIGNATURE_MISSING)
		: match(check)
				.when(
					(present: TPresentCheck): boolean => !constantTimeEqual(present.expected, present.received),
					(): TVerification => rejected(WEBHOOK_REJECTION.SIGNATURE_INVALID),
				)
				.when(
					(present: TPresentCheck): boolean =>
						!withinTolerance(present.signedAt, present.now, present.toleranceSeconds),
					(): TVerification => rejected(WEBHOOK_REJECTION.TIMESTAMP_OUT_OF_TOLERANCE),
				)
				.otherwise((present: TPresentCheck): TVerification => ({ ok: true, signedAt: present.signedAt }));

export const parseJson = (rawBody: string): unknown => {
	try {
		return JSON.parse(rawBody);
	} catch {
		return null;
	}
};

export const validDate = (text: string | undefined): Date | null => {
	const parsed = text === undefined ? Number.NaN : Date.parse(text);
	return Number.isNaN(parsed) ? null : new Date(parsed);
};
