import { ACCOUNT_CODE, JOURNAL_KIND, sumBy, type TAccountCode } from "@lr/contracts";
import type { TClock } from "@lr/shared";
import type { TExecutor } from "@lr/shared/db";
import { A } from "@mobily/ts-belt";
import fc from "fast-check";
import { balanceAt } from "./balances";
import { postJournal } from "./post-journal";
import type { TJournal, TJournalDraft, TPostingDraft } from "./types";

export const MODEL_ACCOUNTS: ReadonlyArray<TAccountCode> = [
	ACCOUNT_CODE.BANK_OPERATING,
	ACCOUNT_CODE.CASH_IN_TRANSIT,
	ACCOUNT_CODE.CLEARING_QRIS,
	ACCOUNT_CODE.CUSTOMER_DEPOSITS,
	ACCOUNT_CODE.SALES,
	ACCOUNT_CODE.MDR_QRIS,
];
export const MODEL_START = new Date("2027-01-01T00:00:00Z");

const MINUTE = 60_000;
const HORIZON_MINUTES = 60 * 24 * 20;
const DESCRIPTION = "Generated journal";
const KEY_PREFIX = "prop-";

export const FAR_FUTURE = new Date(MODEL_START.getTime() + 60 * MINUTE * 24 * 40);

type TDebitLeg = {
	readonly account: TAccountCode;
	readonly amount: number;
};

export type TShape = {
	readonly debits: ReadonlyArray<TDebitLeg>;
	readonly credits: ReadonlyArray<TAccountCode>;
	readonly offsetMinutes: number;
};

export const shapeArb: fc.Arbitrary<TShape> = fc.record({
	debits: fc.array(
		fc.record({
			account: fc.constantFrom(...MODEL_ACCOUNTS),
			amount: fc.integer({ min: 1, max: 25_000_000 }),
		}),
		{ minLength: 1, maxLength: 3 },
	),
	credits: fc.array(fc.constantFrom(...MODEL_ACCOUNTS), { minLength: 1, maxLength: 3 }),
	offsetMinutes: fc.integer({ min: 0, max: HORIZON_MINUTES }),
});

export const historyArb: fc.Arbitrary<Array<TShape>> = fc.array(shapeArb, { minLength: 1, maxLength: 8 });

export const instantArb: fc.Arbitrary<Date> = fc
	.integer({ min: -60, max: HORIZON_MINUTES + 60 })
	.map((m: number): Date => new Date(MODEL_START.getTime() + m * MINUTE));

let sequence = 0;
export const nextKey = (): string => {
	sequence += 1;
	return `${KEY_PREFIX}${sequence}`;
};

export const toDraft = (shape: TShape): TJournalDraft => {
	const total = sumBy(shape.debits, (leg: TDebitLeg): number => leg.amount);
	const credits = total < A.length(shape.credits) ? A.take(shape.credits, 1) : shape.credits;
	const share = Math.floor(total / A.length(credits));
	const creditLines = A.mapWithIndex(
		credits,
		(index: number, account: TAccountCode): TPostingDraft => ({
			accountCode: account,
			amount: -(index === A.length(credits) - 1 ? total - share * (A.length(credits) - 1) : share),
		}),
	);
	return {
		kind: JOURNAL_KIND.MANUAL,
		description: DESCRIPTION,
		idempotencyKey: nextKey(),
		effectiveAt: new Date(MODEL_START.getTime() + shape.offsetMinutes * MINUTE),
		lines: [
			...A.map(
				shape.debits,
				(leg: TDebitLeg): TPostingDraft => ({ accountCode: leg.account, amount: leg.amount }),
			),
			...creditLines,
		],
	};
};

export const postAll = async (
	db: TExecutor,
	clock: TClock,
	drafts: ReadonlyArray<TJournalDraft>,
): Promise<ReadonlyArray<TJournal>> =>
	A.reduce(
		drafts,
		Promise.resolve<ReadonlyArray<TJournal>>([]),
		async (
			previous: Promise<ReadonlyArray<TJournal>>,
			draft: TJournalDraft,
		): Promise<ReadonlyArray<TJournal>> =>
			A.append(await previous, (await postJournal(db, draft, clock)).journal),
	);

export const snapshot = async (
	db: TExecutor,
	instants: ReadonlyArray<Date>,
): Promise<ReadonlyArray<number>> =>
	Promise.all(
		A.flat(
			A.map(
				MODEL_ACCOUNTS,
				(account: TAccountCode): ReadonlyArray<Promise<number>> =>
					A.map(instants, (instant: Date): Promise<number> => balanceAt(db, account, { asOf: instant })),
			),
		),
	);

const amountFor = (draft: TJournalDraft, account: TAccountCode): number =>
	sumBy(
		A.filter(draft.lines, (line: TPostingDraft): boolean => line.accountCode === account),
		(line: TPostingDraft): number => line.amount,
	);

export const modelBalances = (
	journals: ReadonlyArray<TJournalDraft>,
	instants: ReadonlyArray<Date>,
): ReadonlyArray<number> =>
	A.flat(
		A.map(
			MODEL_ACCOUNTS,
			(account: TAccountCode): ReadonlyArray<number> =>
				A.map(instants, (instant: Date): number =>
					sumBy(
						A.filter(
							journals,
							(draft: TJournalDraft): boolean => draft.effectiveAt.getTime() <= instant.getTime(),
						),
						(draft: TJournalDraft): number => amountFor(draft, account),
					),
				),
		),
	);
