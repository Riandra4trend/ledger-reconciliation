import type { TClock, TLogger } from "@lr/shared";
import { serializeError } from "@lr/shared";
import type { TDb } from "@lr/shared/db";
import { A } from "@mobily/ts-belt";
import { asc, eq, isNull, sql } from "drizzle-orm";
import { outboxMessages, type TOutboxRow } from "../db/schema";
import { PAYMENT_LOG_EVENT } from "../log-events";

export type TPublisher = (message: TOutboxRow) => Promise<void>;

export type TRelayResult = {
	readonly published: number;
	readonly failed: boolean;
};

export type TRelayDeps = {
	readonly db: TDb;
	readonly clock: TClock;
	readonly logger: TLogger;
};

const DEFAULT_BATCH = 200;
const MAX_ERROR_LENGTH = 200;

const markPublished = async (deps: TRelayDeps, message: TOutboxRow): Promise<void> => {
	await deps.db
		.update(outboxMessages)
		.set({ publishedAt: deps.clock.now(), attempts: sql`${outboxMessages.attempts} + 1`, lastError: null })
		.where(eq(outboxMessages.id, message.id));
};

const markFailed = async (deps: TRelayDeps, message: TOutboxRow, error: unknown): Promise<void> => {
	const detail = serializeError(error);
	await deps.db
		.update(outboxMessages)
		.set({
			attempts: sql`${outboxMessages.attempts} + 1`,
			lastError: String(detail.code ?? detail.message ?? "").slice(0, MAX_ERROR_LENGTH),
		})
		.where(eq(outboxMessages.id, message.id));
	deps.logger.error(PAYMENT_LOG_EVENT.OUTBOX_FAILED, {
		message_id: message.id,
		topic: message.topic,
		err: detail,
	});
};

export const pendingMessages = (db: TDb, limit: number): Promise<ReadonlyArray<TOutboxRow>> =>
	db
		.select()
		.from(outboxMessages)
		.where(isNull(outboxMessages.publishedAt))
		.orderBy(asc(outboxMessages.id))
		.limit(limit);

export const relayOutbox = async (
	deps: TRelayDeps,
	publish: TPublisher,
	limit: number = DEFAULT_BATCH,
): Promise<TRelayResult> => {
	const pending = await pendingMessages(deps.db, limit);
	return A.reduce(
		pending,
		Promise.resolve<TRelayResult>({ published: 0, failed: false }),
		async (previous: Promise<TRelayResult>, message: TOutboxRow): Promise<TRelayResult> => {
			const state = await previous;
			if (state.failed) {
				return state;
			}
			try {
				await publish(message);
				await markPublished(deps, message);
				return { published: state.published + 1, failed: false };
			} catch (error) {
				await markFailed(deps, message, error);
				return { published: state.published, failed: true };
			}
		},
	);
};
