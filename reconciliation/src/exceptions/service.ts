import {
	ACCOUNT_CODE,
	ERROR_CODE,
	EXCEPTION_KIND,
	EXCEPTION_STATUS,
	EXCEPTION_SUBJECT,
	MATCH_SCOPE,
	MATCH_STATUS,
	MATCH_TIER,
	MEMBER_TYPE,
	REASON_CODE,
	type TAccountCode,
	type TAssignBody,
	type TResolutionAction,
	type TResolveBody,
	wibEndOfDay,
} from "@lr/contracts";
import { postJournal } from "@lr/ledger";
import { appError, requireRow } from "@lr/shared";
import type { TTx } from "@lr/shared/db";
import { A, D } from "@mobily/ts-belt";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { reconExceptions, type TExceptionRow } from "../db/schema";
import type { TReconDeps } from "../deps";
import { loadBankUniverse, memberOfItemId } from "../items/bank-items";
import { RECON_LOG_EVENT } from "../log-events";
import { confirmGroupWithin, loadGroup } from "../matching/confirm";
import { insertGroup, setGroupJournal } from "../matching/persist";
import { resolutionJournal, resolutionOptions, type TExceptionContext } from "./resolution";

const ACCOUNT_CODES = D.values(ACCOUNT_CODE) as unknown as [TAccountCode, ...TAccountCode[]];
const postSchema = z.object({ account: z.enum(ACCOUNT_CODES), amount: z.number().int() });
const RESOLUTION_SIGNATURE = "resolution:";

export const exceptionContext = (row: TExceptionRow): TExceptionContext => ({
	id: row.id,
	kind: row.kind,
	subjectType: row.subjectType,
	provider: row.provider,
	post: postSchema.parse(row.detail.post),
});

const loadOpen = async (tx: TTx, id: number): Promise<TExceptionRow> => {
	const [row] = await tx.select().from(reconExceptions).where(eq(reconExceptions.id, id)).for("update");
	if (row === undefined) {
		throw appError(ERROR_CODE.NOT_FOUND, { exceptionId: id });
	}
	if (row.status === EXCEPTION_STATUS.RESOLVED) {
		throw appError(ERROR_CODE.EXCEPTION_ALREADY_RESOLVED, { exceptionId: id });
	}
	return row;
};

export const assignException = async (
	deps: TReconDeps,
	id: number,
	input: TAssignBody,
	actor: string,
): Promise<TExceptionRow> => {
	const updated = await deps.db.transaction(async (tx: TTx): Promise<TExceptionRow> => {
		await loadOpen(tx, id);
		const [row] = await tx
			.update(reconExceptions)
			.set({ status: EXCEPTION_STATUS.ASSIGNED, assignee: input.assignee, assignedAt: deps.clock.now() })
			.where(eq(reconExceptions.id, id))
			.returning();
		return requireRow(row);
	});
	deps.logger.info(RECON_LOG_EVENT.EXCEPTION_ASSIGNED, { exception_id: id, actor });
	return updated;
};

export const resolutionDate = (row: TExceptionRow, now: Date): Date =>
	row.subjectType === EXCEPTION_SUBJECT.STATEMENT_LINE ? wibEndOfDay(row.ageBasisOn) : now;

const consumesSubject = (row: TExceptionRow): boolean =>
	row.subjectType === EXCEPTION_SUBJECT.STATEMENT_LINE || row.kind === EXCEPTION_KIND.LATE;

const consumeSubject = async (
	tx: TTx,
	deps: TReconDeps,
	row: TExceptionRow,
	action: TResolutionAction,
	journalId: number,
	actor: string,
): Promise<void> => {
	const member =
		row.subjectType === EXCEPTION_SUBJECT.STATEMENT_LINE
			? { memberType: MEMBER_TYPE.STATEMENT_LINE, memberId: row.subjectId }
			: memberOfItemId(row.subjectId);
	const amount = Math.abs(row.amount);
	const group = await insertGroup(tx, {
		scope: MATCH_SCOPE.BANK,
		tier: MATCH_TIER.MANUAL,
		confidence: 1000,
		status: MATCH_STATUS.CONFIRMED,
		signature: `${RESOLUTION_SIGNATURE}${row.id}`,
		reasons: [{ code: REASON_CODE.MANUAL, params: { action, exceptionId: row.id } }],
		alternatives: [],
		statementAmount: amount,
		itemsAmount: amount,
		members: [{ ...member, amount }],
		now: deps.clock.now(),
		actor,
	});
	await setGroupJournal(tx, group.id, journalId);
};

export const resolveException = async (
	deps: TReconDeps,
	id: number,
	input: TResolveBody,
	actor: string,
): Promise<TExceptionRow> => {
	const resolved = await deps.db.transaction(async (tx: TTx): Promise<TExceptionRow> => {
		const row = await loadOpen(tx, id);
		const context = exceptionContext(row);
		const options = resolutionOptions(context);
		if (!A.includes(options, input.action)) {
			throw appError(ERROR_CODE.RESOLUTION_NOT_ALLOWED, { exceptionId: row.id, options });
		}
		if (row.subjectType === EXCEPTION_SUBJECT.MATCH_GROUP) {
			const group = await loadGroup(tx, Number(row.subjectId));
			const pending = group.status === MATCH_STATUS.SUGGESTED;
			await (pending
				? confirmGroupWithin(tx, await loadBankUniverse(tx), group, deps.clock, actor)
				: Promise.resolve(0));
		}
		const posted = await postJournal(
			tx,
			resolutionJournal(context, input.action, input.note, resolutionDate(row, deps.clock.now())),
			deps.clock,
		);
		await (consumesSubject(row)
			? consumeSubject(tx, deps, row, input.action, posted.journal.id, actor)
			: Promise.resolve());
		const [updated] = await tx
			.update(reconExceptions)
			.set({
				status: EXCEPTION_STATUS.RESOLVED,
				resolutionAction: input.action,
				resolutionNote: input.note,
				resolutionJournalId: posted.journal.id,
				resolvedAt: deps.clock.now(),
				resolvedBy: actor,
			})
			.where(eq(reconExceptions.id, row.id))
			.returning();
		return requireRow(updated);
	});
	deps.logger.info(RECON_LOG_EVENT.EXCEPTION_RESOLVED, {
		exception_id: id,
		action: input.action,
		journal_id: resolved.resolutionJournalId,
		actor,
	});
	return resolved;
};
