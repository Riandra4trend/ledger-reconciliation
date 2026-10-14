import { ACCOUNT_CODE, ERROR_CODE, type TStatementFormat, type TStatementImportBody } from "@lr/contracts";
import { appError, maskValue, sha256Hex } from "@lr/shared";
import type { TTx } from "@lr/shared/db";
import { A } from "@mobily/ts-belt";
import { desc, eq } from "drizzle-orm";
import { statementImports, statementLines, type TStatementLineInsert } from "../db/schema";
import type { TReconDeps } from "../deps";
import { RECON_LOG_EVENT } from "../log-events";
import { parseStatement } from "../parse";
import type { TParsedStatement, TParsedStatementLine } from "../parse/types";
import { checkChain, checkStatementTotals, type TPreviousStatement } from "./statement-checks";

export type TStatementImportSummary = {
	readonly id: number;
	readonly format: TStatementFormat;
	readonly fileName: string;
	readonly bankAccountNo: string;
	readonly periodStart: string;
	readonly periodEnd: string;
	readonly openingBalance: number;
	readonly closingBalance: number;
	readonly lineCount: number;
	readonly credits: number;
	readonly debits: number;
	readonly importedAt: Date;
};

const total = (lines: ReadonlyArray<TParsedStatementLine>, credit: boolean): number =>
	A.reduce(
		A.filter(lines, (line: TParsedStatementLine): boolean => (credit ? line.amount > 0 : line.amount < 0)),
		0,
		(sum: number, line: TParsedStatementLine): number => sum + line.amount,
	);

const previousFor = async (tx: TTx, accountNo: string): Promise<TPreviousStatement | null> => {
	const [previous] = await tx
		.select({ periodEnd: statementImports.periodEnd, closingBalance: statementImports.closingBalance })
		.from(statementImports)
		.where(eq(statementImports.bankAccountNo, accountNo))
		.orderBy(desc(statementImports.periodEnd))
		.limit(1);
	return previous ?? null;
};

const store = async (
	tx: TTx,
	parsed: TParsedStatement,
	input: TStatementImportBody,
	fileSha256: string,
	now: Date,
): Promise<number> => {
	const [created] = await tx
		.insert(statementImports)
		.values({
			accountCode: ACCOUNT_CODE.BANK_OPERATING,
			bankAccountNo: parsed.bankAccountNo,
			format: parsed.format,
			fileName: input.fileName,
			fileSha256,
			periodStart: parsed.periodStart,
			periodEnd: parsed.periodEnd,
			openingBalance: parsed.openingBalance,
			closingBalance: parsed.closingBalance,
			lineCount: A.length(parsed.lines),
			importedAt: now,
		})
		.returning({ id: statementImports.id });
	const importId = created?.id ?? 0;
	await (A.isEmpty(parsed.lines)
		? Promise.resolve()
		: tx
				.insert(statementLines)
				.values([
					...A.map(
						parsed.lines,
						(line: TParsedStatementLine): TStatementLineInsert => ({ importId, ...line }),
					),
				]));
	return importId;
};

export const importStatement = async (
	deps: TReconDeps,
	input: TStatementImportBody,
): Promise<TStatementImportSummary> => {
	const parsed = parseStatement(input.content);
	checkStatementTotals(parsed);
	const fileSha256 = sha256Hex(input.content);
	const now = deps.clock.now();
	const id = await deps.db.transaction(async (tx: TTx): Promise<number> => {
		const [duplicate] = await tx
			.select({ id: statementImports.id })
			.from(statementImports)
			.where(eq(statementImports.fileSha256, fileSha256));
		if (duplicate !== undefined) {
			throw appError(ERROR_CODE.IMPORT_DUPLICATE_FILE, { importId: duplicate.id });
		}
		checkChain(await previousFor(tx, parsed.bankAccountNo), parsed);
		return store(tx, parsed, input, fileSha256, now);
	});
	deps.logger.info(RECON_LOG_EVENT.STATEMENT_IMPORTED, { import_id: id, lines: A.length(parsed.lines) });
	return {
		id,
		format: parsed.format,
		fileName: input.fileName,
		bankAccountNo: maskValue(parsed.bankAccountNo),
		periodStart: parsed.periodStart,
		periodEnd: parsed.periodEnd,
		openingBalance: parsed.openingBalance,
		closingBalance: parsed.closingBalance,
		lineCount: A.length(parsed.lines),
		credits: total(parsed.lines, true),
		debits: total(parsed.lines, false),
		importedAt: now,
	};
};
