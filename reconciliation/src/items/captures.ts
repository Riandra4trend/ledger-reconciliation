import {
	addDays,
	contractFee,
	ITEM_KIND,
	JOURNAL_KIND,
	PROVIDER_PROFILE,
	PROVIDERS,
	type TProvider,
	toWibDate,
} from "@lr/contracts";
import { ledgerJournals } from "@lr/ledger";
import type { TExecutor } from "@lr/shared/db";
import { A } from "@mobily/ts-belt";
import { asc, inArray } from "drizzle-orm";
import { z } from "zod";
import type { TEngineItem } from "../engine/types";

export type TCaptureRecord = {
	readonly memberId: string;
	readonly journalId: number;
	readonly provider: TProvider;
	readonly providerTxnId: string;
	readonly orderRef: string;
	readonly vaNumber: string | null;
	readonly gross: number;
	readonly excess: number;
	readonly occurredAt: Date;
	readonly refund: boolean;
};

const providerSchema = z.enum(PROVIDERS as unknown as [TProvider, ...TProvider[]]);

const metadataSchema = z.object({
	provider: providerSchema,
	providerTxnId: z.string(),
	orderRef: z.string(),
	vaNumber: z.string().nullable().optional(),
	gross: z.number().int().optional(),
	amount: z.number().int().optional(),
	excess: z.number().int().optional(),
});

export const CAPTURE_ITEM_PREFIX = "capture:";
export const BATCH_ITEM_PREFIX = "batch:";

export const loadCaptureRecords = async (db: TExecutor): Promise<ReadonlyArray<TCaptureRecord>> => {
	const rows = await db
		.select({
			id: ledgerJournals.id,
			kind: ledgerJournals.kind,
			sourceId: ledgerJournals.sourceId,
			effectiveAt: ledgerJournals.effectiveAt,
			metadata: ledgerJournals.metadata,
		})
		.from(ledgerJournals)
		.where(inArray(ledgerJournals.kind, [JOURNAL_KIND.PAYMENT_CAPTURED, JOURNAL_KIND.PAYMENT_REFUNDED]))
		.orderBy(asc(ledgerJournals.effectiveAt), asc(ledgerJournals.id));
	return A.filterMap(rows, (row): TCaptureRecord | undefined => {
		const parsed = metadataSchema.safeParse(row.metadata);
		if (!parsed.success || row.sourceId === null) {
			return undefined;
		}
		const refund = row.kind === JOURNAL_KIND.PAYMENT_REFUNDED;
		return {
			memberId: row.sourceId,
			journalId: row.id,
			provider: parsed.data.provider,
			providerTxnId: parsed.data.providerTxnId,
			orderRef: parsed.data.orderRef,
			vaNumber: parsed.data.vaNumber ?? null,
			gross: refund ? -(parsed.data.amount ?? 0) : (parsed.data.gross ?? 0),
			excess: parsed.data.excess ?? 0,
			occurredAt: row.effectiveAt,
			refund,
		};
	});
};

export const captureItemId = (record: TCaptureRecord): string => `${CAPTURE_ITEM_PREFIX}${record.memberId}`;

export const captureToItem = (record: TCaptureRecord): TEngineItem => {
	const profile = PROVIDER_PROFILE[record.provider];
	const fee = record.refund ? 0 : contractFee(record.provider, record.gross);
	const expectedOn = addDays(toWibDate(record.occurredAt), profile.settlementLagDays);
	return {
		id: captureItemId(record),
		kind: ITEM_KIND.CAPTURE,
		provider: record.provider,
		references: A.filterMap(
			[record.vaNumber, record.orderRef, record.providerTxnId],
			(value): string | undefined => value ?? undefined,
		),
		expectedAmount: record.gross - fee,
		grossAmount: record.gross,
		feeAmount: fee,
		occurredAt: record.occurredAt.toISOString(),
		expectedOn,
		windowEnd: addDays(expectedOn, profile.settlementGraceDays),
	};
};
