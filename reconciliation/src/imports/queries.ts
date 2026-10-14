import { maskValue } from "@lr/shared";
import type { TExecutor } from "@lr/shared/db";
import { A } from "@mobily/ts-belt";
import { desc } from "drizzle-orm";
import {
	settlementBatches,
	settlementImports,
	statementImports,
	type TSettlementBatchRow,
	type TSettlementImportRow,
	type TStatementImportRow,
} from "../db/schema";

export type TImportHistory = {
	readonly statements: ReadonlyArray<TStatementImportRow>;
	readonly settlements: ReadonlyArray<TSettlementImportRow>;
	readonly batches: ReadonlyArray<TSettlementBatchRow>;
};

export const importHistory = async (db: TExecutor): Promise<TImportHistory> => {
	const statements = await db.select().from(statementImports).orderBy(desc(statementImports.periodEnd));
	return {
		statements: A.map(
			statements,
			(row: TStatementImportRow): TStatementImportRow => ({
				...row,
				bankAccountNo: maskValue(row.bankAccountNo),
			}),
		),
		settlements: await db.select().from(settlementImports).orderBy(desc(settlementImports.importedAt)),
		batches: await db.select().from(settlementBatches).orderBy(desc(settlementBatches.payoutDate)),
	};
};
