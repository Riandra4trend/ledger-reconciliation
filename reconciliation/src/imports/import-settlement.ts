import { ERROR_CODE, type TProvider, type TSettlementImportBody } from "@lr/contracts";
import { postJournal } from "@lr/ledger";
import { appError, sha256Hex } from "@lr/shared";
import type { TTx } from "@lr/shared/db";
import { A } from "@mobily/ts-belt";
import { eq, inArray } from "drizzle-orm";
import {
	settlementBatches,
	settlementImports,
	settlementLines,
	type TSettlementLineInsert,
} from "../db/schema";
import type { TReconDeps } from "../deps";
import { RECON_LOG_EVENT } from "../log-events";
import { runSettlementMatching, type TSettlementMatchSummary } from "../matching/settlement-matching";
import { parseSettlementCsv } from "../parse/settlement";
import type { TParsedSettlement, TParsedSettlementBatch, TParsedSettlementLine } from "../parse/types";
import { batchTotals, settlementBatchJournal } from "./settlement-journal";

export type TSettlementBatchSummary = {
	readonly batchId: string;
	readonly payoutDate: string;
	readonly net: number;
	readonly lines: number;
};

type TSettlementOutcome = {
	readonly importId: number;
	readonly matching: TSettlementMatchSummary;
};

export type TSettlementImportSummary = {
	readonly id: number;
	readonly provider: TProvider;
	readonly fileName: string;
	readonly batches: ReadonlyArray<TSettlementBatchSummary>;
	readonly lineCount: number;
	readonly matching: TSettlementMatchSummary;
	readonly importedAt: Date;
};

const checkLines = (parsed: TParsedSettlement): void => {
	A.forEach(parsed.batches, (batch: TParsedSettlementBatch): void => {
		const broken = A.find(
			batch.lines,
			(line: TParsedSettlementLine): boolean => line.gross - line.fee !== line.net,
		);
		if (broken !== undefined && broken !== null) {
			throw appError(ERROR_CODE.SETTLEMENT_TOTALS_MISMATCH, {
				batchId: batch.batchId,
				line: broken.lineNo,
				gross: broken.gross,
				fee: broken.fee,
				net: broken.net,
			});
		}
	});
};

const storeBatch = async (
	deps: TReconDeps,
	tx: TTx,
	importId: number,
	provider: TProvider,
	batch: TParsedSettlementBatch,
): Promise<void> => {
	const posted = await postJournal(tx, settlementBatchJournal(provider, batch), deps.clock);
	const totals = batchTotals(provider, batch);
	await tx.insert(settlementBatches).values({
		id: batch.batchId,
		importId,
		provider,
		payoutDate: batch.payoutDate,
		grossTotal: totals.gross,
		feeTotal: totals.fee,
		netTotal: totals.net,
		lineCount: A.length(batch.lines),
		journalId: posted.journal.id,
	});
	await tx
		.insert(settlementLines)
		.values([
			...A.map(
				batch.lines,
				(line: TParsedSettlementLine): TSettlementLineInsert => ({ batchId: batch.batchId, ...line }),
			),
		]);
};

export const importSettlement = async (
	deps: TReconDeps,
	input: TSettlementImportBody,
): Promise<TSettlementImportSummary> => {
	const parsed = parseSettlementCsv(input.provider, input.content);
	checkLines(parsed);
	const fileSha256 = sha256Hex(input.content);
	const now = deps.clock.now();
	const batchIds = A.map(parsed.batches, (batch: TParsedSettlementBatch): string => batch.batchId);
	const lineCount = A.reduce(
		parsed.batches,
		0,
		(sum: number, batch: TParsedSettlementBatch): number => sum + A.length(batch.lines),
	);
	const outcome = await deps.db.transaction(async (tx: TTx): Promise<TSettlementOutcome> => {
		const [duplicate] = await tx
			.select({ id: settlementImports.id })
			.from(settlementImports)
			.where(eq(settlementImports.fileSha256, fileSha256));
		if (duplicate !== undefined) {
			throw appError(ERROR_CODE.IMPORT_DUPLICATE_FILE, { importId: duplicate.id });
		}
		const known = await tx
			.select({ id: settlementBatches.id })
			.from(settlementBatches)
			.where(inArray(settlementBatches.id, [...batchIds]));
		if (!A.isEmpty(known)) {
			throw appError(ERROR_CODE.SETTLEMENT_BATCH_EXISTS, { batchIds: A.map(known, (row): string => row.id) });
		}
		const [created] = await tx
			.insert(settlementImports)
			.values({
				provider: input.provider,
				fileName: input.fileName,
				fileSha256,
				batchCount: A.length(parsed.batches),
				lineCount,
				importedAt: now,
			})
			.returning({ id: settlementImports.id });
		const importId = created?.id ?? 0;
		await A.reduce(
			parsed.batches,
			Promise.resolve(),
			async (previous: Promise<void>, batch: TParsedSettlementBatch): Promise<void> => {
				await previous;
				await storeBatch(deps, tx, importId, input.provider, batch);
			},
		);
		return { importId, matching: await runSettlementMatching(deps, tx) };
	});
	deps.logger.info(RECON_LOG_EVENT.SETTLEMENT_IMPORTED, {
		import_id: outcome.importId,
		batches: A.length(batchIds),
	});
	return {
		id: outcome.importId,
		provider: input.provider,
		fileName: input.fileName,
		batches: A.map(
			parsed.batches,
			(batch: TParsedSettlementBatch): TSettlementBatchSummary => ({
				batchId: batch.batchId,
				payoutDate: batch.payoutDate,
				net: batchTotals(input.provider, batch).net,
				lines: A.length(batch.lines),
			}),
		),
		lineCount,
		matching: outcome.matching,
		importedAt: now,
	};
};
