import {
	ERROR_CODE,
	isProvider,
	type TErrorCode,
	type TPaymentStatus,
	type TProvider,
	TRANSITION_OUTCOME,
	type TWebhookOutcome,
	type TWebhookRejection,
	WEBHOOK_OUTCOME,
	WEBHOOK_REJECTION,
} from "@lr/contracts";
import { appError, sha256Hex, type TClock, type TLogger } from "@lr/shared";
import type { TDb, TTx } from "@lr/shared/db";
import { A } from "@mobily/ts-belt";
import { and, eq, sql } from "drizzle-orm";
import { webhookInbox, webhookRejections } from "./db/schema";
import { inboxStatusFor, replayDeferred } from "./deferred";
import { PAYMENT_LOG_EVENT } from "./log-events";
import { applyEvent } from "./process-event";
import { PROVIDER_ADAPTERS } from "./providers/registry";
import type { TPaymentEvent, TWebhookRequest } from "./providers/types";
import { EFFECT } from "./state-machine";

export type TPaymentsDeps = {
	readonly db: TDb;
	readonly clock: TClock;
	readonly logger: TLogger;
	readonly secrets: Readonly<Record<TProvider, string>>;
	readonly toleranceSeconds: number;
};

export type TReceiveResult = {
	readonly outcome: TWebhookOutcome;
	readonly eventId: string;
	readonly intentId: number | null;
	readonly status: TPaymentStatus | null;
	readonly replayedDeferred: number;
};

const REJECTION_ERROR: Readonly<Record<TWebhookRejection, TErrorCode>> = {
	[WEBHOOK_REJECTION.SIGNATURE_MISSING]: ERROR_CODE.SIGNATURE_MISSING,
	[WEBHOOK_REJECTION.SIGNATURE_INVALID]: ERROR_CODE.SIGNATURE_INVALID,
	[WEBHOOK_REJECTION.TIMESTAMP_OUT_OF_TOLERANCE]: ERROR_CODE.TIMESTAMP_OUT_OF_TOLERANCE,
	[WEBHOOK_REJECTION.PAYLOAD_INVALID]: ERROR_CODE.PAYLOAD_INVALID,
};

const reject = async (
	deps: TPaymentsDeps,
	provider: TProvider,
	reason: TWebhookRejection,
	bodySha256: string,
): Promise<never> => {
	await deps.db
		.insert(webhookRejections)
		.values({ provider, reason, bodySha256, receivedAt: deps.clock.now() });
	deps.logger.warn(PAYMENT_LOG_EVENT.WEBHOOK_REJECTED, { provider, reason, body_sha256: bodySha256 });
	throw appError(REJECTION_ERROR[reason], { provider });
};

const storedEvent = (event: TPaymentEvent): Record<string, unknown> => ({
	...event,
	occurredAt: event.occurredAt.toISOString(),
});

const insertInbox = async (
	tx: TTx,
	event: TPaymentEvent,
	signedAt: Date,
	bodySha256: string,
	now: Date,
): Promise<number | null> => {
	const [row] = await tx
		.insert(webhookInbox)
		.values({
			provider: event.provider,
			eventId: event.eventId,
			eventType: event.type,
			event: storedEvent(event),
			bodySha256,
			signedAt,
			receivedAt: now,
			status: inboxStatusFor(TRANSITION_OUTCOME.APPLIED),
			outcome: WEBHOOK_OUTCOME.APPLIED,
			attempts: 1,
		})
		.onConflictDoNothing()
		.returning({ id: webhookInbox.id });
	return row?.id ?? null;
};

const duplicateDelivery = async (tx: TTx, event: TPaymentEvent): Promise<TReceiveResult> => {
	const [row] = await tx
		.update(webhookInbox)
		.set({ attempts: sql`${webhookInbox.attempts} + 1` })
		.where(and(eq(webhookInbox.provider, event.provider), eq(webhookInbox.eventId, event.eventId)))
		.returning({ intentId: webhookInbox.intentId });
	return {
		outcome: WEBHOOK_OUTCOME.DUPLICATE_EVENT,
		eventId: event.eventId,
		intentId: row?.intentId ?? null,
		status: null,
		replayedDeferred: 0,
	};
};

const processFresh = async (
	deps: TPaymentsDeps,
	tx: TTx,
	inboxId: number,
	event: TPaymentEvent,
): Promise<TReceiveResult> => {
	const now = deps.clock.now();
	const applied = await applyEvent(tx, inboxId, event, now);
	await tx
		.update(webhookInbox)
		.set({
			intentId: applied.intentId,
			status: inboxStatusFor(applied.outcome),
			outcome: applied.outcome,
			processedAt: now,
		})
		.where(eq(webhookInbox.id, inboxId));
	const captured = A.some(applied.effects, (effect): boolean => effect.type === EFFECT.CAPTURE);
	const replayed =
		captured && applied.intentId !== null ? await replayDeferred(tx, applied.intentId, now) : 0;
	return {
		outcome: applied.outcome,
		eventId: event.eventId,
		intentId: applied.intentId,
		status: applied.status,
		replayedDeferred: replayed,
	};
};

export const receiveWebhook = async (
	deps: TPaymentsDeps,
	providerKey: string,
	request: TWebhookRequest,
): Promise<TReceiveResult> => {
	if (!isProvider(providerKey)) {
		throw appError(ERROR_CODE.UNKNOWN_PROVIDER, { provider: providerKey });
	}
	const adapter = PROVIDER_ADAPTERS[providerKey];
	const bodySha256 = sha256Hex(request.rawBody);
	const now = deps.clock.now();
	const verification = adapter.verify({
		request,
		secret: deps.secrets[providerKey],
		now,
		toleranceSeconds: deps.toleranceSeconds,
	});
	if (!verification.ok) {
		return reject(deps, providerKey, verification.reason, bodySha256);
	}
	const event = adapter.parse(request.rawBody);
	if (event === null) {
		return reject(deps, providerKey, WEBHOOK_REJECTION.PAYLOAD_INVALID, bodySha256);
	}
	const result = await deps.db.transaction(async (tx: TTx): Promise<TReceiveResult> => {
		const inboxId = await insertInbox(tx, event, verification.signedAt, bodySha256, now);
		return inboxId === null ? duplicateDelivery(tx, event) : processFresh(deps, tx, inboxId, event);
	});
	deps.logger.info(PAYMENT_LOG_EVENT.WEBHOOK_ACCEPTED, {
		provider: providerKey,
		event_id: event.eventId,
		outcome: result.outcome,
		intent_id: result.intentId,
	});
	return result;
};
