import type { TAccountCode, TAccountType, TJournalKind, TSourceType } from "@lr/contracts";
import { bigint, integer, jsonb, pgTable, text, timestamp } from "drizzle-orm/pg-core";

const TZ = { withTimezone: true, mode: "date" } as const;
const NUMBER = { mode: "number" } as const;

export const ledgerAccounts = pgTable("ledger_accounts", {
	code: text("code").$type<TAccountCode>().primaryKey(),
	name: text("name").notNull(),
	type: text("type").$type<TAccountType>().notNull(),
	createdAt: timestamp("created_at", TZ).notNull().defaultNow(),
});

export const ledgerJournals = pgTable("ledger_journals", {
	id: bigint("id", NUMBER).primaryKey().generatedAlwaysAsIdentity(),
	kind: text("kind").$type<TJournalKind>().notNull(),
	description: text("description").notNull(),
	idempotencyKey: text("idempotency_key").notNull(),
	requestHash: text("request_hash").notNull(),
	effectiveAt: timestamp("effective_at", TZ).notNull(),
	recordedAt: timestamp("recorded_at", TZ).notNull(),
	reversesJournalId: bigint("reverses_journal_id", NUMBER),
	sourceType: text("source_type").$type<TSourceType>(),
	sourceId: text("source_id"),
	metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull(),
});

export const ledgerPostings = pgTable("ledger_postings", {
	id: bigint("id", NUMBER).primaryKey().generatedAlwaysAsIdentity(),
	journalId: bigint("journal_id", NUMBER).notNull(),
	lineNo: integer("line_no").notNull(),
	accountCode: text("account_code").$type<TAccountCode>().notNull(),
	amount: bigint("amount", NUMBER).notNull(),
	memo: text("memo"),
});

export type TJournalRow = typeof ledgerJournals.$inferSelect;
export type TPostingRow = typeof ledgerPostings.$inferSelect;
export type TAccountRow = typeof ledgerAccounts.$inferSelect;
export type TPostingInsert = typeof ledgerPostings.$inferInsert;
export type TAccountInsert = typeof ledgerAccounts.$inferInsert;
