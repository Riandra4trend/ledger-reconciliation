import {
	basisPointsOf,
	JOURNAL_KIND,
	PROVIDER_PROFILE,
	PROVIDERS,
	sumBy,
	type TAccountCode,
	type TFeeAnalysis,
	type TFeeRow,
	type TJournalKind,
	type TProvider,
	wibDayStart,
	wibNextDayStart,
} from "@lr/contracts";
import { ledgerJournals, ledgerPostings } from "@lr/ledger";
import type { TExecutor } from "@lr/shared/db";
import { A } from "@mobily/ts-belt";
import { and, eq, gte, inArray, lt } from "drizzle-orm";

type TMovement = {
	readonly journalId: number;
	readonly kind: TJournalKind;
	readonly accountCode: TAccountCode;
	readonly amount: number;
	readonly metadata: Record<string, unknown>;
};

const SETTLING: ReadonlyArray<TJournalKind> = [JOURNAL_KIND.SETTLEMENT_BATCH, JOURNAL_KIND.BANK_RECEIPT];
const CONTRACTED_FEE = "contractedFee";
const CHARGED_FEE = "fee";
const PROVIDER_KEY = "provider";

const settlingJournals = (
	movements: ReadonlyArray<TMovement>,
	provider: TProvider,
): ReadonlyArray<TMovement> =>
	A.uniqBy(
		A.filter(
			movements,
			(movement: TMovement): boolean =>
				A.includes(SETTLING, movement.kind) && movement.metadata[PROVIDER_KEY] === provider,
		),
		(movement: TMovement): number => movement.journalId,
	);

const chargedBy = (journal: TMovement, feePostings: ReadonlyArray<TMovement>): number =>
	journal.kind === JOURNAL_KIND.SETTLEMENT_BATCH
		? Number(journal.metadata[CHARGED_FEE] ?? 0)
		: sumBy(
				A.filter(feePostings, (posting: TMovement): boolean => posting.journalId === journal.journalId),
				(posting: TMovement): number => posting.amount,
			);

const rowFor = (provider: TProvider, movements: ReadonlyArray<TMovement>): TFeeRow => {
	const profile = PROVIDER_PROFILE[provider];
	const on = (account: TAccountCode): ReadonlyArray<TMovement> =>
		A.filter(movements, (movement: TMovement): boolean => movement.accountCode === account);
	const captures = A.filter(
		on(profile.clearingAccount),
		(movement: TMovement): boolean => movement.kind === JOURNAL_KIND.PAYMENT_CAPTURED,
	);
	const settled = A.filter(on(profile.clearingAccount), (movement: TMovement): boolean =>
		A.includes(SETTLING, movement.kind),
	);
	const settledGross = -sumBy(settled, (movement: TMovement): number => movement.amount);
	const journals = settlingJournals(movements, provider);
	const feesCharged = sumBy(journals, (journal: TMovement): number =>
		chargedBy(journal, on(profile.feeAccount)),
	);
	const contractedFees = sumBy(journals, (journal: TMovement): number =>
		Number(journal.metadata[CONTRACTED_FEE] ?? 0),
	);
	return {
		provider,
		channel: profile.channel,
		feeAccount: profile.feeAccount,
		clearingAccount: profile.clearingAccount,
		captures: A.length(captures),
		capturedGross: sumBy(captures, (movement: TMovement): number => movement.amount),
		settledGross,
		feesBooked: sumBy(on(profile.feeAccount), (movement: TMovement): number => movement.amount),
		feesCharged,
		contractedFees,
		variance: feesCharged - contractedFees,
		effectiveBasisPoints: basisPointsOf(feesCharged, settledGross),
		contractBasisPoints: profile.feeBasisPoints,
		contractFlat: profile.feeFlat,
	};
};

export const feeAnalysis = async (db: TExecutor, from: string, to: string): Promise<TFeeAnalysis> => {
	const accounts = A.flat(
		A.map(
			PROVIDERS,
			(provider: TProvider): ReadonlyArray<TAccountCode> => [
				PROVIDER_PROFILE[provider].clearingAccount,
				PROVIDER_PROFILE[provider].feeAccount,
			],
		),
	);
	const movements: ReadonlyArray<TMovement> = await db
		.select({
			journalId: ledgerJournals.id,
			kind: ledgerJournals.kind,
			accountCode: ledgerPostings.accountCode,
			amount: ledgerPostings.amount,
			metadata: ledgerJournals.metadata,
		})
		.from(ledgerPostings)
		.innerJoin(ledgerJournals, eq(ledgerJournals.id, ledgerPostings.journalId))
		.where(
			and(
				inArray(ledgerPostings.accountCode, [...accounts]),
				gte(ledgerJournals.effectiveAt, wibDayStart(from)),
				lt(ledgerJournals.effectiveAt, wibNextDayStart(to)),
			),
		);
	const rows = A.map(PROVIDERS, (provider: TProvider): TFeeRow => rowFor(provider, movements));
	const total = (pick: (row: TFeeRow) => number): number => sumBy(rows, pick);
	const settledGross = total((row): number => row.settledGross);
	const feesCharged = total((row): number => row.feesCharged);
	return {
		from,
		to,
		rows,
		totals: {
			captures: total((row): number => row.captures),
			capturedGross: total((row): number => row.capturedGross),
			settledGross,
			feesBooked: total((row): number => row.feesBooked),
			feesCharged,
			contractedFees: total((row): number => row.contractedFees),
			variance: total((row): number => row.variance),
			effectiveBasisPoints: basisPointsOf(feesCharged, settledGross),
		},
	};
};
