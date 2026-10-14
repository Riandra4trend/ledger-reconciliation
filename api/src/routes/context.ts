import { addDays, toWibDate } from "@lr/contracts";
import { statementImports } from "@lr/reconciliation";
import { sql } from "drizzle-orm";
import type { TApiDeps } from "../deps";

export type TRange = {
	readonly from: string;
	readonly to: string;
};

const DEFAULT_SPAN_DAYS = 13;

export const asOfDate = (deps: TApiDeps): string => toWibDate(deps.clock.now());

export const statementRange = async (deps: TApiDeps): Promise<TRange | null> => {
	const [row] = await deps.database.db
		.select({
			from: sql<string | null>`min(${statementImports.periodStart})::text`,
			to: sql<string | null>`max(${statementImports.periodEnd})::text`,
		})
		.from(statementImports);
	return row?.from === null || row?.from === undefined || row.to === null
		? null
		: { from: row.from, to: row.to };
};

export const rangeOr = async (
	deps: TApiDeps,
	from: string | undefined,
	to: string | undefined,
): Promise<TRange> => {
	const fallback = (await statementRange(deps)) ?? {
		from: addDays(asOfDate(deps), -DEFAULT_SPAN_DAYS),
		to: asOfDate(deps),
	};
	return { from: from ?? fallback.from, to: to ?? fallback.to };
};
