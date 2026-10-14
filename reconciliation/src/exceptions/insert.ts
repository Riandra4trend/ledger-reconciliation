import { EXCEPTION_STATUS } from "@lr/contracts";
import type { TExecutor } from "@lr/shared/db";
import { A } from "@mobily/ts-belt";
import { reconExceptions, type TExceptionInsert } from "../db/schema";
import { draftKey, exceptionKey, type TExceptionDraft } from "./drafts";

export const insertDrafts = async (
	db: TExecutor,
	now: Date,
	drafts: ReadonlyArray<TExceptionDraft>,
): Promise<number> => {
	const existing = new Set(
		A.map(
			await db
				.select({
					kind: reconExceptions.kind,
					type: reconExceptions.subjectType,
					id: reconExceptions.subjectId,
				})
				.from(reconExceptions),
			(row): string => exceptionKey(row.kind, row.type, row.id),
		),
	);
	const fresh = A.uniqBy(
		A.reject(drafts, (draft: TExceptionDraft): boolean => existing.has(draftKey(draft))),
		draftKey,
	);
	if (A.isEmpty(fresh)) {
		return 0;
	}
	await db
		.insert(reconExceptions)
		.values([
			...A.map(
				fresh,
				(draft: TExceptionDraft): TExceptionInsert => ({
					kind: draft.kind,
					status: EXCEPTION_STATUS.OPEN,
					subjectType: draft.subjectType,
					subjectId: draft.subjectId,
					provider: draft.provider,
					amount: draft.amount,
					difference: draft.difference,
					reference: draft.reference,
					detail: { ...draft.detail, post: draft.post },
					detectedAt: now,
					ageBasisOn: draft.ageBasisOn,
				}),
			),
		])
		.onConflictDoNothing();
	return A.length(fresh);
};
