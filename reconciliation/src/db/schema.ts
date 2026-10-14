import type {
	TAccountCode,
	TExceptionKind,
	TExceptionStatus,
	TExceptionSubject,
	TMatchScope,
	TMatchStatus,
	TMatchTier,
	TMemberType,
	TProvider,
	TResolutionAction,
	TStatementFormat,
} from "@lr/contracts";
import { bigint, boolean, date, integer, jsonb, pgTable, text, timestamp } from "drizzle-orm/pg-core";

const TZ = { withTimezone: true, mode: "date" } as const;
const NUMBER = { mode: "number" } as const;
const ISO = { mode: "string" } as const;

export const statementImports = pgTable("recon_statement_imports", {
	id: bigint("id", NUMBER).primaryKey().generatedAlwaysAsIdentity(),
	accountCode: text("account_code").$type<TAccountCode>().notNull(),
	bankAccountNo: text("bank_account_no").notNull(),
	format: text("format").$type<TStatementFormat>().notNull(),
	fileName: text("file_name").notNull(),
	fileSha256: text("file_sha256").notNull(),
	periodStart: date("period_start", ISO).notNull(),
	periodEnd: date("period_end", ISO).notNull(),
	openingBalance: bigint("opening_balance", NUMBER).notNull(),
	closingBalance: bigint("closing_balance", NUMBER).notNull(),
	lineCount: integer("line_count").notNull(),
	importedAt: timestamp("imported_at", TZ).notNull(),
});

export const statementLines = pgTable("recon_statement_lines", {
	id: bigint("id", NUMBER).primaryKey().generatedAlwaysAsIdentity(),
	importId: bigint("import_id", NUMBER).notNull(),
	lineNo: integer("line_no").notNull(),
	bookedOn: date("booked_on", ISO).notNull(),
	amount: bigint("amount", NUMBER).notNull(),
	description: text("description").notNull(),
	bankReference: text("bank_reference"),
	balanceAfter: bigint("balance_after", NUMBER),
});

export const settlementImports = pgTable("recon_settlement_imports", {
	id: bigint("id", NUMBER).primaryKey().generatedAlwaysAsIdentity(),
	provider: text("provider").$type<TProvider>().notNull(),
	fileName: text("file_name").notNull(),
	fileSha256: text("file_sha256").notNull(),
	batchCount: integer("batch_count").notNull(),
	lineCount: integer("line_count").notNull(),
	importedAt: timestamp("imported_at", TZ).notNull(),
});

export const settlementBatches = pgTable("recon_settlement_batches", {
	id: text("id").primaryKey(),
	importId: bigint("import_id", NUMBER).notNull(),
	provider: text("provider").$type<TProvider>().notNull(),
	payoutDate: date("payout_date", ISO).notNull(),
	grossTotal: bigint("gross_total", NUMBER).notNull(),
	feeTotal: bigint("fee_total", NUMBER).notNull(),
	netTotal: bigint("net_total", NUMBER).notNull(),
	lineCount: integer("line_count").notNull(),
	journalId: bigint("journal_id", NUMBER).notNull(),
});

export const settlementLines = pgTable("recon_settlement_lines", {
	id: bigint("id", NUMBER).primaryKey().generatedAlwaysAsIdentity(),
	batchId: text("batch_id").notNull(),
	lineNo: integer("line_no").notNull(),
	providerTxnId: text("provider_txn_id").notNull(),
	orderRef: text("order_ref").notNull(),
	transactedAt: timestamp("transacted_at", TZ).notNull(),
	gross: bigint("gross", NUMBER).notNull(),
	fee: bigint("fee", NUMBER).notNull(),
	net: bigint("net", NUMBER).notNull(),
});

export const matchGroups = pgTable("recon_match_groups", {
	id: bigint("id", NUMBER).primaryKey().generatedAlwaysAsIdentity(),
	scope: text("scope").$type<TMatchScope>().notNull(),
	tier: text("tier").$type<TMatchTier>().notNull(),
	confidence: integer("confidence").notNull(),
	status: text("status").$type<TMatchStatus>().notNull(),
	signature: text("signature").notNull(),
	reasons: jsonb("reasons").$type<ReadonlyArray<Record<string, unknown>>>().notNull(),
	alternatives: jsonb("alternatives").$type<ReadonlyArray<ReadonlyArray<string>>>().notNull(),
	statementAmount: bigint("statement_amount", NUMBER).notNull(),
	itemsAmount: bigint("items_amount", NUMBER).notNull(),
	difference: bigint("difference", NUMBER).notNull(),
	journalId: bigint("journal_id", NUMBER),
	createdAt: timestamp("created_at", TZ).notNull(),
	decidedAt: timestamp("decided_at", TZ),
	decidedBy: text("decided_by"),
});

export const matchMembers = pgTable("recon_match_members", {
	id: bigint("id", NUMBER).primaryKey().generatedAlwaysAsIdentity(),
	groupId: bigint("group_id", NUMBER).notNull(),
	scope: text("scope").$type<TMatchScope>().notNull(),
	memberType: text("member_type").$type<TMemberType>().notNull(),
	memberId: text("member_id").notNull(),
	amount: bigint("amount", NUMBER).notNull(),
	active: boolean("active").notNull(),
});

export const reconExceptions = pgTable("recon_exceptions", {
	id: bigint("id", NUMBER).primaryKey().generatedAlwaysAsIdentity(),
	kind: text("kind").$type<TExceptionKind>().notNull(),
	status: text("status").$type<TExceptionStatus>().notNull(),
	subjectType: text("subject_type").$type<TExceptionSubject>().notNull(),
	subjectId: text("subject_id").notNull(),
	provider: text("provider").$type<TProvider>(),
	amount: bigint("amount", NUMBER).notNull(),
	difference: bigint("difference", NUMBER).notNull(),
	reference: text("reference"),
	detail: jsonb("detail").$type<Record<string, unknown>>().notNull(),
	detectedAt: timestamp("detected_at", TZ).notNull(),
	ageBasisOn: date("age_basis_on", ISO).notNull(),
	assignee: text("assignee"),
	assignedAt: timestamp("assigned_at", TZ),
	resolutionAction: text("resolution_action").$type<TResolutionAction>(),
	resolutionNote: text("resolution_note"),
	resolutionJournalId: bigint("resolution_journal_id", NUMBER),
	resolvedAt: timestamp("resolved_at", TZ),
	resolvedBy: text("resolved_by"),
});

export type TStatementLineRow = typeof statementLines.$inferSelect;
export type TStatementImportRow = typeof statementImports.$inferSelect;
export type TSettlementBatchRow = typeof settlementBatches.$inferSelect;
export type TSettlementLineRow = typeof settlementLines.$inferSelect;
export type TMatchGroupRow = typeof matchGroups.$inferSelect;
export type TMatchMemberRow = typeof matchMembers.$inferSelect;
export type TExceptionRow = typeof reconExceptions.$inferSelect;
export type TSettlementImportRow = typeof settlementImports.$inferSelect;
export type TStatementLineInsert = typeof statementLines.$inferInsert;
export type TSettlementLineInsert = typeof settlementLines.$inferInsert;
export type TMatchMemberInsert = typeof matchMembers.$inferInsert;
export type TExceptionInsert = typeof reconExceptions.$inferInsert;
