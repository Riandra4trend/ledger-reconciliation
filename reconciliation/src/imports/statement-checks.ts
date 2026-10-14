import { addDays, ERROR_CODE } from "@lr/contracts";
import { appError } from "@lr/shared";
import { A } from "@mobily/ts-belt";
import type { TParsedStatement, TParsedStatementLine } from "../parse/types";

export const CHECK_FAILURE = {
	CLOSING_BALANCE: "closing_balance",
	RUNNING_BALANCE: "running_balance",
	LINE_OUTSIDE_PERIOD: "line_outside_period",
	GAP: "gap",
	OVERLAP: "overlap",
	OPENING_BALANCE: "opening_balance",
} as const;

export type TPreviousStatement = {
	readonly periodEnd: string;
	readonly closingBalance: number;
};

type TRunning = {
	readonly balance: number;
	readonly broken: TParsedStatementLine | null;
	readonly expected: number;
};

export const checkStatementTotals = (statement: TParsedStatement): void => {
	const start: TRunning = { balance: statement.openingBalance, broken: null, expected: 0 };
	const running = A.reduce(
		statement.lines,
		start,
		(state: TRunning, line: TParsedStatementLine): TRunning => {
			const balance = state.balance + line.amount;
			const mismatch = state.broken === null && line.balanceAfter !== null && line.balanceAfter !== balance;
			return mismatch ? { balance, broken: line, expected: balance } : { ...state, balance };
		},
	);
	if (running.broken !== null) {
		throw appError(ERROR_CODE.STATEMENT_TOTALS_MISMATCH, {
			reason: CHECK_FAILURE.RUNNING_BALANCE,
			line: running.broken.lineNo,
			expected: running.expected,
			stated: running.broken.balanceAfter,
		});
	}
	if (running.balance !== statement.closingBalance) {
		throw appError(ERROR_CODE.STATEMENT_TOTALS_MISMATCH, {
			reason: CHECK_FAILURE.CLOSING_BALANCE,
			expected: running.balance,
			stated: statement.closingBalance,
		});
	}
	const outside = A.find(
		statement.lines,
		(line: TParsedStatementLine): boolean =>
			line.bookedOn < statement.periodStart || line.bookedOn > statement.periodEnd,
	);
	if (outside !== undefined && outside !== null) {
		throw appError(ERROR_CODE.STATEMENT_TOTALS_MISMATCH, {
			reason: CHECK_FAILURE.LINE_OUTSIDE_PERIOD,
			line: outside.lineNo,
			bookedOn: outside.bookedOn,
		});
	}
};

export const checkChain = (previous: TPreviousStatement | null, statement: TParsedStatement): void => {
	if (previous === null) {
		return;
	}
	const expectedStart = addDays(previous.periodEnd, 1);
	if (statement.periodStart !== expectedStart) {
		throw appError(ERROR_CODE.STATEMENT_CHAIN_BROKEN, {
			reason: statement.periodStart > expectedStart ? CHECK_FAILURE.GAP : CHECK_FAILURE.OVERLAP,
			expectedStart,
			periodStart: statement.periodStart,
		});
	}
	if (statement.openingBalance !== previous.closingBalance) {
		throw appError(ERROR_CODE.STATEMENT_CHAIN_BROKEN, {
			reason: CHECK_FAILURE.OPENING_BALANCE,
			expectedOpening: previous.closingBalance,
			openingBalance: statement.openingBalance,
		});
	}
};
