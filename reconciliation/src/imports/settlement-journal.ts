import {
	ACCOUNT_CODE,
	contractFee,
	JOURNAL_KIND,
	PROVIDER_PROFILE,
	SOURCE_TYPE,
	sumBy,
	type TProvider,
	wibDayStart,
} from "@lr/contracts";
import type { TJournalDraft, TPostingDraft } from "@lr/ledger";
import { A } from "@mobily/ts-belt";
import { RECON_MESSAGE } from "../messages";
import type { TParsedSettlementBatch, TParsedSettlementLine } from "../parse/types";

export type TBatchTotals = {
	readonly gross: number;
	readonly fee: number;
	readonly net: number;
	readonly contractedFee: number;
};

const SETTLEMENT_KEY_PREFIX = "settlement:";
const SEPARATOR = ":";

export const batchTotals = (provider: TProvider, batch: TParsedSettlementBatch): TBatchTotals => ({
	gross: sumBy(batch.lines, (line: TParsedSettlementLine): number => line.gross),
	fee: sumBy(batch.lines, (line: TParsedSettlementLine): number => line.fee),
	net: sumBy(batch.lines, (line: TParsedSettlementLine): number => line.net),
	contractedFee: sumBy(batch.lines, (line: TParsedSettlementLine): number =>
		line.gross > 0 ? contractFee(provider, line.gross) : 0,
	),
});

export const settlementBatchJournal = (provider: TProvider, batch: TParsedSettlementBatch): TJournalDraft => {
	const totals = batchTotals(provider, batch);
	const profile = PROVIDER_PROFILE[provider];
	const lines: ReadonlyArray<TPostingDraft> = [
		{ accountCode: ACCOUNT_CODE.CASH_IN_TRANSIT, amount: totals.net },
		{ accountCode: profile.feeAccount, amount: totals.contractedFee },
		{ accountCode: ACCOUNT_CODE.FEE_VARIANCE, amount: totals.fee - totals.contractedFee },
		{ accountCode: profile.clearingAccount, amount: -totals.gross },
	];
	return {
		kind: JOURNAL_KIND.SETTLEMENT_BATCH,
		description: RECON_MESSAGE.SETTLEMENT_BATCH(provider, batch.batchId, A.length(batch.lines)),
		idempotencyKey: `${SETTLEMENT_KEY_PREFIX}${provider}${SEPARATOR}${batch.batchId}`,
		effectiveAt: wibDayStart(batch.payoutDate),
		source: { type: SOURCE_TYPE.SETTLEMENT_BATCH, id: batch.batchId },
		metadata: {
			provider,
			batchId: batch.batchId,
			payoutDate: batch.payoutDate,
			lines: A.length(batch.lines),
			...totals,
		},
		lines: A.filter(lines, (line: TPostingDraft): boolean => line.amount !== 0),
	};
};
