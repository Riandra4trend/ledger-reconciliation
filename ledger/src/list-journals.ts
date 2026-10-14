import {
	parseJournalNumber,
	type TAccountCode,
	type TJournalKind,
	type TSourceType,
	toRupiah,
} from "@lr/contracts";
import type { TExecutor } from "@lr/shared/db";
import { A } from "@mobily/ts-belt";
import { and, desc, eq, gte, lte, or, type SQL, sql } from "drizzle-orm";
import { ledgerJournals, ledgerPostings } from "./db/schema";

export type TJournalFilter = {
	readonly accountCode?: TAccountCode;
	readonly kind?: TJournalKind;
	readonly sourceType?: TSourceType;
	readonly sourceId?: string;
	readonly from?: Date;
	readonly to?: Date;
	readonly search?: string;
	readonly limit: number;
	readonly offset: number;
};

export type TJournalSummary = {
	readonly id: number;
	readonly kind: TJournalKind;
	readonly description: string;
	readonly effectiveAt: Date;
	readonly recordedAt: Date;
	readonly total: number;
	readonly accountAmount: number | null;
	readonly sourceType: TSourceType | null;
	readonly sourceId: string | null;
	readonly reversesJournalId: number | null;
};

export type TJournalPage = {
	readonly items: ReadonlyArray<TJournalSummary>;
	readonly total: number;
};

type TListRow = {
	readonly id: number;
	readonly kind: TJournalKind;
	readonly description: string;
	readonly effectiveAt: Date;
	readonly recordedAt: Date;
	readonly reversesJournalId: number | null;
	readonly sourceType: TSourceType | null;
	readonly sourceId: string | null;
	readonly total: string | null;
	readonly accountAmount: string | null;
};

const searchFilter = (search: string | undefined): SQL | undefined => {
	const text = search?.trim() ?? "";
	if (text.length === 0) {
		return undefined;
	}
	const id = parseJournalNumber(text);
	const pattern = `%${text}%`;
	return or(
		sql`${ledgerJournals.description} ilike ${pattern}`,
		sql`${ledgerJournals.sourceId} ilike ${pattern}`,
		sql`${ledgerJournals.metadata}::text ilike ${pattern}`,
		id === null ? undefined : eq(ledgerJournals.id, id),
	);
};

const accountFilter = (accountCode: TAccountCode | undefined): SQL | undefined =>
	accountCode === undefined
		? undefined
		: sql`exists (select 1 from ${ledgerPostings} where ${ledgerPostings.journalId} = ${ledgerJournals.id} and ${ledgerPostings.accountCode} = ${accountCode})`;

const optional = <T>(value: T | undefined, build: (present: T) => SQL): SQL | undefined =>
	value === undefined ? undefined : build(value);

const accountAmountColumn = (accountCode: TAccountCode | undefined): SQL<string | null> =>
	accountCode === undefined
		? sql<string | null>`null`
		: sql<
				string | null
			>`(select sum(p.amount)::text from ledger_postings p where p.journal_id = ledger_journals.id and p.account_code = ${accountCode})`;

const toSummary = (row: TListRow): TJournalSummary => ({
	id: row.id,
	kind: row.kind,
	description: row.description,
	effectiveAt: row.effectiveAt,
	recordedAt: row.recordedAt,
	total: toRupiah(row.total ?? 0),
	accountAmount: row.accountAmount === null ? null : toRupiah(row.accountAmount),
	sourceType: row.sourceType,
	sourceId: row.sourceId,
	reversesJournalId: row.reversesJournalId,
});

export const listJournals = async (db: TExecutor, filter: TJournalFilter): Promise<TJournalPage> => {
	const where = and(
		accountFilter(filter.accountCode),
		optional(filter.kind, (kind: TJournalKind): SQL => eq(ledgerJournals.kind, kind)),
		optional(filter.sourceType, (type: TSourceType): SQL => eq(ledgerJournals.sourceType, type)),
		optional(filter.sourceId, (id: string): SQL => eq(ledgerJournals.sourceId, id)),
		optional(filter.from, (from: Date): SQL => gte(ledgerJournals.effectiveAt, from)),
		optional(filter.to, (to: Date): SQL => lte(ledgerJournals.effectiveAt, to)),
		searchFilter(filter.search),
	);
	const rows: ReadonlyArray<TListRow> = await db
		.select({
			id: ledgerJournals.id,
			kind: ledgerJournals.kind,
			description: ledgerJournals.description,
			effectiveAt: ledgerJournals.effectiveAt,
			recordedAt: ledgerJournals.recordedAt,
			reversesJournalId: ledgerJournals.reversesJournalId,
			sourceType: ledgerJournals.sourceType,
			sourceId: ledgerJournals.sourceId,
			total: sql<
				string | null
			>`(select sum(p.amount)::text from ledger_postings p where p.journal_id = ledger_journals.id and p.amount > 0)`,
			accountAmount: accountAmountColumn(filter.accountCode),
		})
		.from(ledgerJournals)
		.where(where)
		.orderBy(desc(ledgerJournals.effectiveAt), desc(ledgerJournals.id))
		.limit(filter.limit)
		.offset(filter.offset);
	const [counted] = await db.select({ count: sql<string>`count(*)::text` }).from(ledgerJournals).where(where);
	return { total: toRupiah(counted?.count ?? 0), items: A.map(rows, toSummary) };
};
