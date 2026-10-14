import { ACCOUNT_CODE, ACCOUNT_TYPE, type TAccountCode, type TAccountType } from "@lr/contracts";
import type { TExecutor } from "@lr/shared/db";
import { A, D } from "@mobily/ts-belt";
import { ledgerAccounts, type TAccountInsert } from "./db/schema";
import { ACCOUNT_NAME } from "./messages";

export type TAccountDefinition = {
	readonly code: TAccountCode;
	readonly type: TAccountType;
	readonly name: string;
};

const TYPE_BY_FIRST_DIGIT: Readonly<Record<string, TAccountType>> = {
	"1": ACCOUNT_TYPE.ASSET,
	"2": ACCOUNT_TYPE.LIABILITY,
	"3": ACCOUNT_TYPE.EQUITY,
	"4": ACCOUNT_TYPE.REVENUE,
	"5": ACCOUNT_TYPE.EXPENSE,
};

const CONTRA_REVENUE: ReadonlyArray<TAccountCode> = [ACCOUNT_CODE.SALES_REFUNDS];

export const ACCOUNT_CODES: ReadonlyArray<TAccountCode> = D.values(ACCOUNT_CODE);

export const accountType = (code: TAccountCode): TAccountType =>
	TYPE_BY_FIRST_DIGIT[code.charAt(0)] ?? ACCOUNT_TYPE.ASSET;

export const isDebitNormal = (code: TAccountCode): boolean => {
	const type = accountType(code);
	return type === ACCOUNT_TYPE.ASSET || type === ACCOUNT_TYPE.EXPENSE || A.includes(CONTRA_REVENUE, code);
};

export const presentBalance = (code: TAccountCode, signedAmount: number): number =>
	isDebitNormal(code) ? signedAmount : -signedAmount;

export const CHART_OF_ACCOUNTS: ReadonlyArray<TAccountDefinition> = A.map(
	ACCOUNT_CODES,
	(code: TAccountCode): TAccountDefinition => ({ code, type: accountType(code), name: ACCOUNT_NAME[code] }),
);

export const installChartOfAccounts = async (db: TExecutor): Promise<void> => {
	await db
		.insert(ledgerAccounts)
		.values([...A.map(CHART_OF_ACCOUNTS, (account: TAccountDefinition): TAccountInsert => ({ ...account }))])
		.onConflictDoNothing();
};

export const listAccounts = async (db: TExecutor): Promise<ReadonlyArray<TAccountDefinition>> =>
	db
		.select({ code: ledgerAccounts.code, type: ledgerAccounts.type, name: ledgerAccounts.name })
		.from(ledgerAccounts)
		.orderBy(ledgerAccounts.code);
