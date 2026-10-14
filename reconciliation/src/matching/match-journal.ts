import {
	ACCOUNT_CODE,
	ERROR_CODE,
	ITEM_KIND,
	JOURNAL_KIND,
	PROVIDER_PROFILE,
	SOURCE_TYPE,
	sumBy,
	type TProvider,
	wibEndOfDay,
} from "@lr/contracts";
import type { TJournalDraft, TPostingDraft } from "@lr/ledger";
import { appError } from "@lr/shared";
import { A } from "@mobily/ts-belt";
import { tolerance } from "../engine/proposal";
import type { TEngineItem } from "../engine/types";
import { RECON_MESSAGE } from "../messages";

export type TMatchJournalInput = {
	readonly groupId: number;
	readonly lineAmount: number;
	readonly bookedOn: string;
	readonly lineIds: ReadonlyArray<string>;
	readonly items: ReadonlyArray<TEngineItem>;
};

const MATCH_KEY_PREFIX = "match:";

const nonZero = (lines: ReadonlyArray<TPostingDraft>): ReadonlyArray<TPostingDraft> =>
	A.filter(lines, (line: TPostingDraft): boolean => line.amount !== 0);

const batchLines = (input: TMatchJournalInput): ReadonlyArray<TPostingDraft> => [
	{ accountCode: ACCOUNT_CODE.BANK_OPERATING, amount: input.lineAmount },
	{ accountCode: ACCOUNT_CODE.CASH_IN_TRANSIT, amount: -input.lineAmount },
];

const captureLines = (input: TMatchJournalInput, provider: TProvider): ReadonlyArray<TPostingDraft> => {
	const profile = PROVIDER_PROFILE[provider];
	const gross = sumBy(input.items, (item: TEngineItem): number => item.grossAmount);
	const fee = sumBy(input.items, (item: TEngineItem): number => item.feeAmount);
	const difference = input.lineAmount - (gross - fee);
	const withinTolerance = Math.abs(difference) <= tolerance(A.length(input.items));
	return [
		{ accountCode: ACCOUNT_CODE.BANK_OPERATING, amount: input.lineAmount },
		{ accountCode: profile.feeAccount, amount: withinTolerance ? gross - input.lineAmount : fee },
		{ accountCode: profile.clearingAccount, amount: withinTolerance ? -gross : -(input.lineAmount + fee) },
	];
};

export const matchJournal = (input: TMatchJournalInput): TJournalDraft => {
	const providers = A.uniq(A.map(input.items, (item: TEngineItem): string => item.provider));
	const kinds = A.uniq(A.map(input.items, (item: TEngineItem): string => item.kind));
	const first = input.items[0];
	if (first === undefined || A.length(providers) !== 1 || A.length(kinds) !== 1) {
		throw appError(ERROR_CODE.MATCH_INVALID, { groupId: input.groupId, providers, kinds });
	}
	return {
		kind: JOURNAL_KIND.BANK_RECEIPT,
		description: RECON_MESSAGE.BANK_RECEIPT(first.provider, A.length(input.items)),
		idempotencyKey: `${MATCH_KEY_PREFIX}${input.groupId}`,
		effectiveAt: wibEndOfDay(input.bookedOn),
		source: { type: SOURCE_TYPE.MATCH_GROUP, id: String(input.groupId) },
		metadata: {
			groupId: input.groupId,
			provider: first.provider,
			lineIds: input.lineIds,
			itemIds: A.map(input.items, (item: TEngineItem): string => item.id),
			contractedFee:
				first.kind === ITEM_KIND.SETTLEMENT_BATCH
					? 0
					: sumBy(input.items, (item: TEngineItem): number => item.feeAmount),
		},
		lines: nonZero(
			first.kind === ITEM_KIND.SETTLEMENT_BATCH ? batchLines(input) : captureLines(input, first.provider),
		),
	};
};
