import {
	addDays,
	EXCEPTION_STATUS,
	EXCEPTION_SUBJECT,
	ITEM_KIND,
	LINE_STATE,
	MATCH_SCOPE,
	MATCH_STATUS,
	MEMBER_TYPE,
	sumBy,
	type TLineState,
} from "@lr/contracts";
import type { TExecutor } from "@lr/shared/db";
import { A } from "@mobily/ts-belt";
import { and, eq, gte, inArray, lte, ne } from "drizzle-orm";
import { match, P } from "ts-pattern";
import { matchGroups, matchMembers, reconExceptions, statementLines, type TExceptionRow } from "../db/schema";
import type { TEngineItem, TReason } from "../engine/types";
import {
	itemIdOfMember,
	loadBankUniverse,
	memberKey,
	memberOfItem,
	type TMemberRef,
} from "../items/bank-items";
import type { TWorkbench, TWorkbenchGroup, TWorkbenchItem, TWorkbenchLine } from "./types";

export type TWorkbenchFilter = {
	readonly from: string;
	readonly to: string;
	readonly asOf: string;
};

type TMember = { readonly groupId: number; readonly memberType: string; readonly memberId: string };

const ITEM_MARGIN_DAYS = 3;

const lineState = (group: TWorkbenchGroup | undefined, exception: TExceptionRow | undefined): TLineState =>
	match({ group, exception })
		.with({ exception: P.nonNullable }, (): TLineState => LINE_STATE.EXCEPTION)
		.with({ group: P.nullish }, (): TLineState => LINE_STATE.UNMATCHED)
		.with({ group: { status: MATCH_STATUS.CONFIRMED } }, (): TLineState => LINE_STATE.MATCHED)
		.otherwise((): TLineState => LINE_STATE.SUGGESTED);

const toItem = (item: TEngineItem, groupId: number | null, asOf: string): TWorkbenchItem => ({
	...item,
	label:
		item.kind === ITEM_KIND.SETTLEMENT_BATCH
			? (A.head(item.references) ?? item.id)
			: (item.references[1] ?? item.id),
	groupId,
	late: groupId === null && item.windowEnd < asOf,
});

export const getWorkbench = async (db: TExecutor, filter: TWorkbenchFilter): Promise<TWorkbench> => {
	const lines = await db
		.select()
		.from(statementLines)
		.where(and(gte(statementLines.bookedOn, filter.from), lte(statementLines.bookedOn, filter.to)));
	const members: ReadonlyArray<TMember> = await db
		.select({
			groupId: matchMembers.groupId,
			memberType: matchMembers.memberType,
			memberId: matchMembers.memberId,
		})
		.from(matchMembers)
		.where(and(eq(matchMembers.scope, MATCH_SCOPE.BANK), eq(matchMembers.active, true)));
	const groupByMember = new Map(
		A.map(members, (m: TMember): readonly [string, number] => [`${m.memberType}|${m.memberId}`, m.groupId]),
	);
	const lineIds = A.map(lines, (line): string => String(line.id));
	const groupIds = A.uniq(
		A.filterMap(lineIds, (id: string): number | undefined =>
			groupByMember.get(`${MEMBER_TYPE.STATEMENT_LINE}|${id}`),
		),
	);
	const groupRows = A.isEmpty(groupIds)
		? []
		: await db
				.select()
				.from(matchGroups)
				.where(inArray(matchGroups.id, [...groupIds]));
	const groups = A.map(groupRows, (row): TWorkbenchGroup => {
		const own = A.filter(members, (m: TMember): boolean => m.groupId === row.id);
		return {
			...row,
			reasons: row.reasons as ReadonlyArray<TReason>,
			itemIds: A.filterMap(own, (m: TMember): string | undefined =>
				m.memberType === MEMBER_TYPE.STATEMENT_LINE ? undefined : itemIdOfMember(m as TMemberRef),
			),
			lineIds: A.filterMap(own, (m: TMember): string | undefined =>
				m.memberType === MEMBER_TYPE.STATEMENT_LINE ? m.memberId : undefined,
			),
		};
	});
	const exceptions = await db
		.select()
		.from(reconExceptions)
		.where(and(ne(reconExceptions.status, EXCEPTION_STATUS.RESOLVED)));
	const exceptionFor = (lineId: string, groupId: number | undefined): TExceptionRow | undefined =>
		A.find(
			exceptions,
			(row: TExceptionRow): boolean =>
				(row.subjectType === EXCEPTION_SUBJECT.STATEMENT_LINE && row.subjectId === lineId) ||
				(row.subjectType === EXCEPTION_SUBJECT.MATCH_GROUP && row.subjectId === String(groupId)),
		) ?? undefined;
	const workbenchLines = A.map(lines, (line): TWorkbenchLine => {
		const groupId = groupByMember.get(`${MEMBER_TYPE.STATEMENT_LINE}|${line.id}`);
		const group = A.find(groups, (candidate): boolean => candidate.id === groupId) ?? undefined;
		const exception = exceptionFor(String(line.id), groupId);
		return {
			id: String(line.id),
			bookedOn: line.bookedOn,
			amount: line.amount,
			description: line.description,
			bankReference: line.bankReference,
			state: lineState(group, exception),
			groupId: groupId ?? null,
			exception:
				exception === undefined ? null : { id: exception.id, kind: exception.kind, status: exception.status },
		};
	});
	const universe = await loadBankUniverse(db);
	const grouped = new Set(A.flat(A.map(groups, (group): ReadonlyArray<string> => group.itemIds)));
	const items = A.filterMap(universe.items, (item: TEngineItem): TWorkbenchItem | undefined => {
		const groupId = groupByMember.get(memberKey(memberOfItem(item))) ?? null;
		const relevant =
			grouped.has(item.id) ||
			(groupId === null &&
				item.expectedOn >= addDays(filter.from, -ITEM_MARGIN_DAYS) &&
				item.expectedOn <= addDays(filter.to, 1));
		return relevant ? toItem(item, groupId, filter.asOf) : undefined;
	});
	const count = (state: TLineState): number =>
		A.length(A.filter(workbenchLines, (line): boolean => line.state === state));
	return {
		from: filter.from,
		to: filter.to,
		lines: A.sortBy(workbenchLines, (line): string => `${line.bookedOn}|${line.id.padStart(8, "0")}`),
		groups,
		items: A.sortBy(items, (item): string => `${item.expectedOn}|${item.id}`),
		summary: {
			lines: A.length(workbenchLines),
			matched: count(LINE_STATE.MATCHED),
			suggested: count(LINE_STATE.SUGGESTED),
			exceptions: count(LINE_STATE.EXCEPTION),
			unmatched: count(LINE_STATE.UNMATCHED),
			matchedAmount: sumBy(
				A.filter(workbenchLines, (line): boolean => line.state === LINE_STATE.MATCHED),
				(line): number => line.amount,
			),
			openAmount: sumBy(
				A.filter(workbenchLines, (line): boolean => line.state !== LINE_STATE.MATCHED),
				(line): number => line.amount,
			),
			openItems: A.length(A.filter(items, (item): boolean => item.groupId === null)),
		},
	};
};
