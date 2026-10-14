import { D } from "@mobily/ts-belt";
import { z } from "zod";
import { ISO_DATE_PATTERN } from "../dates";
import { JOURNAL_KIND } from "../keys/ledger";
import { PAYMENT_STATUS } from "../keys/payment";
import { PROVIDER } from "../keys/provider";
import { EXCEPTION_KIND, EXCEPTION_STATUS, EXCEPTION_VIEW, RESOLUTION_ACTION } from "../keys/reconciliation";

const MAX_PAGE = 200;
const MAX_FILE_CHARS = 2_000_000;
const ACCOUNT_PATTERN = /^\d{4}$/;

const isoDate = z.string().regex(ISO_DATE_PATTERN);
const page = {
	limit: z.coerce.number().int().min(1).max(MAX_PAGE).default(50),
	offset: z.coerce.number().int().min(0).default(0),
};

const values = <T extends Record<string, string>>(source: T): [T[keyof T], ...Array<T[keyof T]>] =>
	D.values(source) as [T[keyof T], ...Array<T[keyof T]>];

export const providerSchema = z.enum(values(PROVIDER));

export const rangeQuery = z.object({ from: isoDate.optional(), to: isoDate.optional() });

export const cashQuery = rangeQuery.extend({ knownAt: z.iso.datetime().optional() });

export const asOfQuery = z.object({ asOf: isoDate.optional() });

export const journalQuery = z.object({
	account: z.string().regex(ACCOUNT_PATTERN).optional(),
	kind: z.enum(values(JOURNAL_KIND)).optional(),
	from: isoDate.optional(),
	to: isoDate.optional(),
	q: z.string().max(80).optional(),
	...page,
});

export const exceptionQuery = z.object({
	view: z
		.enum([EXCEPTION_VIEW.ACTIVE, EXCEPTION_VIEW.ALL, ...values(EXCEPTION_STATUS)])
		.default(EXCEPTION_VIEW.ACTIVE),
	kind: z.enum(values(EXCEPTION_KIND)).optional(),
	provider: providerSchema.optional(),
	assignee: z.string().max(80).optional(),
	...page,
});

export const paymentQuery = z.object({
	status: z.enum(values(PAYMENT_STATUS)).optional(),
	provider: providerSchema.optional(),
	q: z.string().max(80).optional(),
	...page,
});

export const assignBody = z.object({ assignee: z.string().trim().min(1).max(80) });

export const resolveBody = z.object({
	action: z.enum(values(RESOLUTION_ACTION)),
	note: z.string().trim().max(500).nullable().default(null),
});

export const reverseBody = z.object({ reason: z.string().trim().min(3).max(200) });

export const manualMatchBody = z.object({
	lineIds: z.array(z.string().min(1)).min(1).max(20),
	itemIds: z.array(z.string().min(1)).min(1).max(50),
});

export const statementImportBody = z.object({
	fileName: z.string().trim().min(1).max(120),
	content: z.string().min(1).max(MAX_FILE_CHARS),
});

export const settlementImportBody = statementImportBody.extend({ provider: providerSchema });

export const createIntentBody = z.object({
	orderRef: z.string().trim().min(3).max(40),
	provider: providerSchema,
	amount: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
	allowPartial: z.boolean().default(false),
	customerLabel: z.string().trim().max(80).nullable().default(null),
	expiresAt: z.iso.datetime(),
});

export type TJournalQuery = z.infer<typeof journalQuery>;
export type TExceptionQuery = z.infer<typeof exceptionQuery>;
export type TPaymentQuery = z.infer<typeof paymentQuery>;
export type TResolveBody = z.infer<typeof resolveBody>;
export type TManualMatchBody = z.infer<typeof manualMatchBody>;
export type TAssignBody = z.infer<typeof assignBody>;
export type TReverseBody = z.infer<typeof reverseBody>;
export type TStatementImportBody = z.infer<typeof statementImportBody>;
export type TSettlementImportBody = z.infer<typeof settlementImportBody>;
export type TCreateIntentBody = z.infer<typeof createIntentBody>;
