import { A } from "@mobily/ts-belt";
import type { TParsedStatementLine } from "./types";

export type TStatementMove = {
	readonly date: string;
	readonly amount: number;
	readonly description: string;
};

export type TRunningStatement = {
	readonly balance: number;
	readonly lines: ReadonlyArray<TParsedStatementLine>;
};

export const runningStatement = (
	opening: number,
	moves: ReadonlyArray<TStatementMove>,
	printBalance: boolean,
): TRunningStatement => {
	const start: TRunningStatement = { balance: opening, lines: [] };
	return A.reduce(moves, start, (state: TRunningStatement, move: TStatementMove): TRunningStatement => {
		const balance = state.balance + move.amount;
		return {
			balance,
			lines: A.append(state.lines, {
				lineNo: A.length(state.lines) + 1,
				bookedOn: move.date,
				amount: move.amount,
				description: move.description,
				bankReference: null,
				balanceAfter: printBalance ? balance : null,
			}),
		};
	});
};
