import {
	EXCEPTION_STATUS,
	EXCEPTION_VIEW,
	type TExceptionQuery,
	type TExceptionStatus,
	type TExceptionView,
	toRupiah,
} from "@lr/contracts";
import type { TExecutor } from "@lr/shared/db";
import { A, D } from "@mobily/ts-belt";
import { and, asc, desc, eq, ne, type SQL, sql } from "drizzle-orm";
import { match } from "ts-pattern";
import { reconExceptions, type TExceptionRow } from "../db/schema";

export type TExceptionPage = {
	readonly items: ReadonlyArray<TExceptionRow>;
	readonly total: number;
	readonly countsByKind: Readonly<Record<string, number>>;
	readonly countsByStatus: Readonly<Record<string, number>>;
};

const viewFilter = (view: TExceptionView): SQL | undefined =>
	match(view)
		.with(EXCEPTION_VIEW.ALL, (): undefined => undefined)
		.with(EXCEPTION_VIEW.ACTIVE, (): SQL => ne(reconExceptions.status, EXCEPTION_STATUS.RESOLVED))
		.otherwise((status: TExceptionStatus): SQL => eq(reconExceptions.status, status));

const countBy = async (
	db: TExecutor,
	column: SQL,
	where: SQL | undefined,
): Promise<Readonly<Record<string, number>>> => {
	const rows = await db
		.select({ key: sql<string>`${column}`, count: sql<string>`count(*)::text` })
		.from(reconExceptions)
		.where(where)
		.groupBy(column);
	return D.fromPairs(A.map(rows, (row): readonly [string, number] => [row.key, toRupiah(row.count)]));
};

export const listExceptions = async (db: TExecutor, filter: TExceptionQuery): Promise<TExceptionPage> => {
	const scope = and(
		filter.provider === undefined ? undefined : eq(reconExceptions.provider, filter.provider),
		filter.assignee === undefined ? undefined : eq(reconExceptions.assignee, filter.assignee),
	);
	const where = and(
		scope,
		viewFilter(filter.view),
		filter.kind === undefined ? undefined : eq(reconExceptions.kind, filter.kind),
	);
	const items = await db
		.select()
		.from(reconExceptions)
		.where(where)
		.orderBy(asc(reconExceptions.ageBasisOn), desc(reconExceptions.amount), asc(reconExceptions.id))
		.limit(filter.limit)
		.offset(filter.offset);
	const [counted] = await db
		.select({ count: sql<string>`count(*)::text` })
		.from(reconExceptions)
		.where(where);
	return {
		items,
		total: toRupiah(counted?.count ?? 0),
		countsByKind: await countBy(db, sql`${reconExceptions.kind}`, and(scope, viewFilter(filter.view))),
		countsByStatus: await countBy(db, sql`${reconExceptions.status}`, scope),
	};
};

export const getException = async (db: TExecutor, id: number): Promise<TExceptionRow | null> => {
	const [row] = await db.select().from(reconExceptions).where(eq(reconExceptions.id, id));
	return row ?? null;
};
