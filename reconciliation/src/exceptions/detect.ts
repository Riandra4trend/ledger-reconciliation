import {
	EXCEPTION_KIND,
	EXCEPTION_SUBJECT,
	MATCH_SCOPE,
	MATCH_STATUS,
	MEMBER_TYPE,
	toWibDate,
} from "@lr/contracts";
import { A } from "@mobily/ts-belt";
import { and, eq, ne } from "drizzle-orm";
import { matchGroups, reconExceptions, type TMatchGroupRow } from "../db/schema";
import type { TReconDeps } from "../deps";
import { tolerance } from "../engine/proposal";
import type { TDuplicateFinding, TEngineItem } from "../engine/types";
import { itemsForMembers, loadBankUniverse, type TBankUniverse, type TMemberRef } from "../items/bank-items";
import type { TCaptureRecord } from "../items/captures";
import { loadStatementLines } from "../items/lines";
import { bankMembers, clearMatched, type TMemberRow } from "./clear-matched";
import {
	duplicateLineDrafts,
	duplicatePaymentDraft,
	lateDraft,
	lineDraft,
	residualAccount,
	type TExceptionDraft,
} from "./drafts";
import { insertDrafts } from "./insert";

type TFlaggedRow = {
	readonly subjectId: string;
};

export type TDetectSummary = {
	readonly opened: number;
	readonly cleared: number;
};

const mismatchDrafts = (
	universe: TBankUniverse,
	groups: ReadonlyArray<TMatchGroupRow>,
	members: ReadonlyArray<TMemberRow>,
): ReadonlyArray<TExceptionDraft> =>
	A.filterMap(groups, (group: TMatchGroupRow): TExceptionDraft | undefined => {
		const own = A.filter(members, (member: TMemberRow): boolean => member.groupId === group.id);
		const items = itemsForMembers(
			universe,
			A.filterMap(own, (member: TMemberRow): TMemberRef | undefined =>
				member.memberType === MEMBER_TYPE.STATEMENT_LINE
					? undefined
					: { memberType: member.memberType as typeof MEMBER_TYPE.CAPTURE, memberId: member.memberId },
			),
		);
		const first = A.head(items);
		if (first === undefined || first === null || Math.abs(group.difference) <= tolerance(A.length(items))) {
			return undefined;
		}
		return {
			kind: EXCEPTION_KIND.AMOUNT_MISMATCH,
			subjectType: EXCEPTION_SUBJECT.MATCH_GROUP,
			subjectId: String(group.id),
			provider: first.provider,
			amount: Math.abs(group.difference),
			difference: group.difference,
			reference: A.head(first.references) ?? null,
			post: { account: residualAccount(items), amount: group.difference },
			ageBasisOn: first.expectedOn,
			detail: { statementAmount: group.statementAmount, itemsAmount: group.itemsAmount, tier: group.tier },
		};
	});

export const detectExceptions = async (
	deps: TReconDeps,
	duplicates: ReadonlyArray<TDuplicateFinding>,
): Promise<TDetectSummary> => {
	const asOf = toWibDate(deps.clock.now());
	const universe = await loadBankUniverse(deps.db);
	const lines = await loadStatementLines(deps.db);
	const members = await bankMembers(deps.db);
	const matchedLines = new Set(
		A.filterMap(members, (m: TMemberRow): string | undefined =>
			m.memberType === MEMBER_TYPE.STATEMENT_LINE ? m.memberId : undefined,
		),
	);
	const flagged = await deps.db
		.select({ subjectId: reconExceptions.subjectId })
		.from(reconExceptions)
		.where(
			and(
				eq(reconExceptions.kind, EXCEPTION_KIND.DUPLICATE),
				eq(reconExceptions.subjectType, EXCEPTION_SUBJECT.STATEMENT_LINE),
			),
		);
	const duplicateIds = new Set([
		...A.map(duplicates, (finding: TDuplicateFinding): string => finding.lineId),
		...A.map(flagged, (row: TFlaggedRow): string => row.subjectId),
	]);
	const groups = await deps.db
		.select()
		.from(matchGroups)
		.where(
			and(
				eq(matchGroups.scope, MATCH_SCOPE.BANK),
				ne(matchGroups.status, MATCH_STATUS.REJECTED),
				ne(matchGroups.difference, 0),
			),
		);
	const drafts = [
		...duplicateLineDrafts(lines, duplicates),
		...A.filterMap(lines, (line): TExceptionDraft | undefined =>
			matchedLines.has(String(line.id)) || duplicateIds.has(String(line.id))
				? undefined
				: lineDraft(EXCEPTION_KIND.UNMATCHED, line, null),
		),
		...mismatchDrafts(universe, groups, members),
		...A.map(
			A.filter(universe.openItems, (item: TEngineItem): boolean => item.windowEnd < asOf),
			lateDraft,
		),
		...A.map(
			A.filter(universe.captures, (record: TCaptureRecord): boolean => record.excess > 0),
			duplicatePaymentDraft,
		),
	];
	const opened = await insertDrafts(deps.db, deps.clock.now(), drafts);
	const cleared = await clearMatched(deps, members);
	return { opened, cleared };
};
