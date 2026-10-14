import {
	addDays,
	ITEM_KIND,
	MATCH_SCOPE,
	MEMBER_TYPE,
	PROVIDER_PROFILE,
	SETTLEMENT_MODE,
	type TMatchScope,
	type TMemberType,
	wibDayStart,
} from "@lr/contracts";
import type { TExecutor } from "@lr/shared/db";
import { A } from "@mobily/ts-belt";
import { and, eq } from "drizzle-orm";
import { matchMembers, settlementBatches, settlementLines, type TSettlementBatchRow } from "../db/schema";
import type { TEngineItem } from "../engine/types";
import {
	BATCH_ITEM_PREFIX,
	CAPTURE_ITEM_PREFIX,
	captureToItem,
	loadCaptureRecords,
	type TCaptureRecord,
} from "./captures";

export type TMemberRef = {
	readonly memberType: TMemberType;
	readonly memberId: string;
};

export type TBankUniverse = {
	readonly items: ReadonlyArray<TEngineItem>;
	readonly openItems: ReadonlyArray<TEngineItem>;
	readonly activeMembers: ReadonlyArray<TMemberRef>;
	readonly captures: ReadonlyArray<TCaptureRecord>;
	readonly batches: ReadonlyArray<TSettlementBatchRow>;
};

const SEPARATOR = "|";
const TXN_SEPARATOR = ":";

export const batchToItem = (batch: TSettlementBatchRow): TEngineItem => ({
	id: `${BATCH_ITEM_PREFIX}${batch.id}`,
	kind: ITEM_KIND.SETTLEMENT_BATCH,
	provider: batch.provider,
	references: [batch.id],
	expectedAmount: batch.netTotal,
	grossAmount: batch.grossTotal,
	feeAmount: batch.feeTotal,
	occurredAt: wibDayStart(batch.payoutDate).toISOString(),
	expectedOn: batch.payoutDate,
	windowEnd: addDays(batch.payoutDate, PROVIDER_PROFILE[batch.provider].settlementGraceDays),
});

export const memberOfItemId = (itemId: string): TMemberRef =>
	itemId.startsWith(BATCH_ITEM_PREFIX)
		? { memberType: MEMBER_TYPE.SETTLEMENT_BATCH, memberId: itemId.slice(BATCH_ITEM_PREFIX.length) }
		: { memberType: MEMBER_TYPE.CAPTURE, memberId: itemId.slice(CAPTURE_ITEM_PREFIX.length) };

export const memberOfItem = (item: TEngineItem): TMemberRef => memberOfItemId(item.id);

export const itemIdOfMember = (member: TMemberRef): string =>
	member.memberType === MEMBER_TYPE.SETTLEMENT_BATCH
		? `${BATCH_ITEM_PREFIX}${member.memberId}`
		: `${CAPTURE_ITEM_PREFIX}${member.memberId}`;

export const memberKey = (member: TMemberRef): string => `${member.memberType}${SEPARATOR}${member.memberId}`;

export const activeMembers = async (db: TExecutor, scope: TMatchScope): Promise<ReadonlyArray<TMemberRef>> =>
	db
		.select({ memberType: matchMembers.memberType, memberId: matchMembers.memberId })
		.from(matchMembers)
		.where(and(eq(matchMembers.scope, scope), eq(matchMembers.active, true)));

const txnKey = (provider: string, providerTxnId: string): string =>
	`${provider}${TXN_SEPARATOR}${providerTxnId}`;

const settledTxnKeys = async (db: TExecutor): Promise<ReadonlySet<string>> => {
	const rows = await db
		.select({ provider: settlementBatches.provider, txn: settlementLines.providerTxnId })
		.from(settlementLines)
		.innerJoin(settlementBatches, eq(settlementBatches.id, settlementLines.batchId));
	return new Set(A.map(rows, (row): string => txnKey(row.provider, row.txn)));
};

const bankEligible = (record: TCaptureRecord, settled: ReadonlySet<string>): boolean =>
	PROVIDER_PROFILE[record.provider].settlementMode === SETTLEMENT_MODE.DIRECT ||
	!settled.has(txnKey(record.provider, record.providerTxnId));

export const loadBankUniverse = async (db: TExecutor): Promise<TBankUniverse> => {
	const batches = await db.select().from(settlementBatches);
	const captures = await loadCaptureRecords(db);
	const settled = await settledTxnKeys(db);
	const members = await activeMembers(db, MATCH_SCOPE.BANK);
	const activeKeys = new Set(A.map(members, memberKey));
	const items = [
		...A.map(batches, batchToItem),
		...A.map(
			A.filter(captures, (record: TCaptureRecord): boolean => bankEligible(record, settled)),
			captureToItem,
		),
	];
	return {
		items,
		openItems: A.reject(items, (item: TEngineItem): boolean => activeKeys.has(memberKey(memberOfItem(item)))),
		activeMembers: members,
		captures,
		batches,
	};
};

export const itemsForMembers = (
	universe: TBankUniverse,
	members: ReadonlyArray<TMemberRef>,
): ReadonlyArray<TEngineItem> => {
	const keys = new Set(A.map(members, memberKey));
	return A.filter(universe.items, (item: TEngineItem): boolean => keys.has(memberKey(memberOfItem(item))));
};
