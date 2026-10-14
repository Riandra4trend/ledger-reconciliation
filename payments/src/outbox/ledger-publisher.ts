import {
	ACCOUNT_CODE,
	JOURNAL_KIND,
	OUTBOX_TOPIC,
	PROVIDER_PROFILE,
	SOURCE_TYPE,
	type TOutboxTopic,
} from "@lr/contracts";
import { postJournal, type TJournalDraft, type TPostingDraft } from "@lr/ledger";
import type { TClock } from "@lr/shared";
import type { TExecutor } from "@lr/shared/db";
import { match } from "ts-pattern";
import type { TOutboxRow } from "../db/schema";
import { PAYMENT_MESSAGE } from "../messages";
import {
	captureMessageSchema,
	refundMessageSchema,
	type TCaptureMessage,
	type TRefundMessage,
} from "./payloads";
import type { TPublisher } from "./relay";

const CAPTURE_KEY_PREFIX = "capture:";
const REFUND_KEY_PREFIX = "refund:";
const SEPARATOR = ":";

export const captureSourceId = (provider: string, providerTxnId: string): string =>
	`${provider}${SEPARATOR}${providerTxnId}`;

const optionalLine = (line: TPostingDraft): ReadonlyArray<TPostingDraft> => (line.amount === 0 ? [] : [line]);

export const captureJournal = (message: TCaptureMessage): TJournalDraft => ({
	kind: JOURNAL_KIND.PAYMENT_CAPTURED,
	description: PAYMENT_MESSAGE.CAPTURED(message.orderRef, message.provider),
	idempotencyKey: `${CAPTURE_KEY_PREFIX}${captureSourceId(message.provider, message.providerTxnId)}`,
	effectiveAt: new Date(message.capturedAt),
	source: { type: SOURCE_TYPE.PAYMENT_CAPTURE, id: captureSourceId(message.provider, message.providerTxnId) },
	metadata: { ...message },
	lines: [
		{ accountCode: PROVIDER_PROFILE[message.provider].clearingAccount, amount: message.gross },
		...optionalLine({ accountCode: ACCOUNT_CODE.SALES, amount: -message.applied }),
		...optionalLine({ accountCode: ACCOUNT_CODE.CUSTOMER_DEPOSITS, amount: -message.excess }),
	],
});

export const refundJournal = (message: TRefundMessage): TJournalDraft => ({
	kind: JOURNAL_KIND.PAYMENT_REFUNDED,
	description: PAYMENT_MESSAGE.REFUNDED(message.orderRef, message.provider),
	idempotencyKey: `${REFUND_KEY_PREFIX}${captureSourceId(message.provider, message.providerTxnId)}`,
	effectiveAt: new Date(message.refundedAt),
	source: { type: SOURCE_TYPE.PAYMENT_REFUND, id: captureSourceId(message.provider, message.providerTxnId) },
	metadata: { ...message },
	lines: [
		{ accountCode: ACCOUNT_CODE.SALES_REFUNDS, amount: message.amount },
		{ accountCode: PROVIDER_PROFILE[message.provider].clearingAccount, amount: -message.amount },
	],
});

export const journalForMessage = (message: TOutboxRow): TJournalDraft =>
	match<TOutboxTopic, TJournalDraft>(message.topic)
		.with(
			OUTBOX_TOPIC.PAYMENT_CAPTURED,
			(): TJournalDraft => captureJournal(captureMessageSchema.parse(message.payload)),
		)
		.with(
			OUTBOX_TOPIC.PAYMENT_REFUNDED,
			(): TJournalDraft => refundJournal(refundMessageSchema.parse(message.payload)),
		)
		.exhaustive();

export const ledgerPublisher =
	(db: TExecutor, clock: TClock): TPublisher =>
	async (message: TOutboxRow): Promise<void> => {
		await postJournal(db, journalForMessage(message), clock);
	};
