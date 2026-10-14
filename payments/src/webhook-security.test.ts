import { PROVIDER, type TProvider, WEBHOOK_REJECTION } from "@lr/contracts";
import { A } from "@mobily/ts-belt";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { QRIS_HEADER } from "./providers/qris";
import { PROVIDER_ADAPTERS } from "./providers/registry";
import type { TVerification, TWebhookRequest } from "./providers/types";
import { VA_HEADER } from "./providers/virtual-account";
import {
	ewalletBody,
	qrisBody,
	signedRequest,
	TEST_EVENT_KIND,
	TEST_SECRETS,
	TOLERANCE_SECONDS,
	type TTestEvent,
	vaBody,
} from "./test-support";

const NOW = new Date("2026-10-06T03:00:00Z");
const SECOND = 1_000;
const EVENT: TTestEvent = {
	eventId: "evt-sec-1",
	kind: TEST_EVENT_KIND.PAID,
	orderRef: "INV-TEST-0001",
	txnId: "TX-0001",
	amount: 152_000,
	at: new Date("2026-10-06T02:59:00Z"),
};

const BODY: Readonly<Record<TProvider, string>> = {
	[PROVIDER.QRIS]: qrisBody(EVENT),
	[PROVIDER.VA]: vaBody(EVENT, "7770100000000042"),
	[PROVIDER.EWALLET]: ewalletBody(EVENT),
};

const verify = (
	provider: TProvider,
	request: TWebhookRequest,
	secret: string = TEST_SECRETS[provider],
): TVerification =>
	PROVIDER_ADAPTERS[provider].verify({ request, secret, now: NOW, toleranceSeconds: TOLERANCE_SECONDS });

const reasonOf = (verification: TVerification): string => (verification.ok ? "ok" : verification.reason);

type TProviderCase = {
	readonly provider: TProvider;
};

describe.each(
	A.map(
		[PROVIDER.QRIS, PROVIDER.VA, PROVIDER.EWALLET],
		(provider: TProvider): TProviderCase => ({ provider }),
	),
)("webhook verification for $provider", ({ provider }): void => {
	const body = BODY[provider];

	it("accepts a request signed with the provider secret", (): void => {
		expect(reasonOf(verify(provider, signedRequest(provider, body, NOW)))).toBe("ok");
		expect(PROVIDER_ADAPTERS[provider].parse(body)?.amount).toBe(152_000);
	});

	it("refuses a body changed after signing, even by whitespace", (): void => {
		const signed = signedRequest(provider, body, NOW);
		const tampered = { ...signed, rawBody: body.replace("152000", "1520000") };
		const reformatted = { ...signed, rawBody: JSON.stringify(JSON.parse(body), null, 2) };
		expect(reasonOf(verify(provider, tampered))).toBe(WEBHOOK_REJECTION.SIGNATURE_INVALID);
		expect(reasonOf(verify(provider, reformatted))).toBe(WEBHOOK_REJECTION.SIGNATURE_INVALID);
	});

	it("refuses a signature made with another secret, and a missing signature", (): void => {
		const forged = signedRequest(provider, body, NOW, "attacker-guess");
		expect(reasonOf(verify(provider, forged))).toBe(WEBHOOK_REJECTION.SIGNATURE_INVALID);
		expect(reasonOf(verify(provider, { ...forged, headers: {} }))).toBe(WEBHOOK_REJECTION.SIGNATURE_MISSING);
	});

	it("refuses a replay signed outside the tolerance window, in the past or the future", (): void => {
		const edge = new Date(NOW.getTime() - (TOLERANCE_SECONDS - 1) * SECOND);
		const stale = new Date(NOW.getTime() - (TOLERANCE_SECONDS + 1) * SECOND);
		const future = new Date(NOW.getTime() + (TOLERANCE_SECONDS + 60) * SECOND);
		expect(reasonOf(verify(provider, signedRequest(provider, body, edge)))).toBe("ok");
		expect(reasonOf(verify(provider, signedRequest(provider, body, stale)))).toBe(
			WEBHOOK_REJECTION.TIMESTAMP_OUT_OF_TOLERANCE,
		);
		expect(reasonOf(verify(provider, signedRequest(provider, body, future)))).toBe(
			WEBHOOK_REJECTION.TIMESTAMP_OUT_OF_TOLERANCE,
		);
	});

	it("parses nothing from a malformed payload", (): void => {
		expect(PROVIDER_ADAPTERS[provider].parse("{not json")).toBeNull();
		expect(PROVIDER_ADAPTERS[provider].parse(JSON.stringify({ id: 1 }))).toBeNull();
	});
});

describe("signed timestamps", (): void => {
	it("refuses a fresh timestamp pasted onto an old signature", (): void => {
		const old = signedRequest(PROVIDER.QRIS, BODY[PROVIDER.QRIS], new Date(NOW.getTime() - 3_600 * SECOND));
		const header = old.headers[QRIS_HEADER.SIGNATURE] ?? "";
		const refreshed = header.replace(/^t=\d+/, `t=${Math.floor(NOW.getTime() / SECOND)}`);
		const replay = { ...old, headers: { [QRIS_HEADER.SIGNATURE]: refreshed } };
		expect(reasonOf(verify(PROVIDER.QRIS, replay))).toBe(WEBHOOK_REJECTION.SIGNATURE_INVALID);
	});

	it("binds the virtual account signature to the request path", (): void => {
		const signed = signedRequest(PROVIDER.VA, BODY[PROVIDER.VA], NOW);
		const moved = { ...signed, path: "/webhooks/qris_demo" };
		expect(reasonOf(verify(PROVIDER.VA, moved))).toBe(WEBHOOK_REJECTION.SIGNATURE_INVALID);
		expect(signed.headers[VA_HEADER.SIGNATURE]).toMatch(/^[A-Za-z0-9+/]+=*$/);
	});

	it("accepts any signed body and refuses any single-character change to it", (): void => {
		fc.assert(
			fc.property(
				fc.constantFrom(PROVIDER.QRIS, PROVIDER.VA, PROVIDER.EWALLET),
				fc.string({ minLength: 1, maxLength: 200 }),
				fc.nat(),
				fc.string({ minLength: 1, maxLength: 1 }),
				(provider, rawBody, position, replacement): void => {
					const signed = signedRequest(provider, rawBody, NOW);
					expect(reasonOf(verify(provider, signed))).toBe("ok");
					const index = position % rawBody.length;
					const changed = `${rawBody.slice(0, index)}${replacement}${rawBody.slice(index + 1)}`;
					fc.pre(changed !== rawBody);
					expect(reasonOf(verify(provider, { ...signed, rawBody: changed }))).toBe(
						WEBHOOK_REJECTION.SIGNATURE_INVALID,
					);
				},
			),
			{ numRuns: 200 },
		);
	});
});
