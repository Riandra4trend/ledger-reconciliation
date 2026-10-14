import {
	EXCEPTION_KIND,
	MATCH_SCOPE,
	MATCH_STATUS,
	MATCH_TIER,
	MEMBER_TYPE,
	REASON_CODE,
} from "@lr/contracts";
import type { TTx } from "@lr/shared/db";
import { A } from "@mobily/ts-belt";
import { asc, eq } from "drizzle-orm";
import { match, P } from "ts-pattern";
import { settlementBatches, settlementLines } from "../db/schema";
import type { TReconDeps } from "../deps";
import { ENGINE } from "../engine/config";
import type { TExceptionDraft } from "../exceptions/drafts";
import { insertDrafts } from "../exceptions/insert";
import { activeMembers, type TMemberRef } from "../items/bank-items";
import { loadCaptureRecords, type TCaptureRecord } from "../items/captures";
import { insertGroup, type TGroupInput } from "./persist";
import { lineDraft, mismatchDrafts, type TSettledLine } from "./settlement-drafts";

export type TSettlementMatchSummary = {
	readonly matched: number;
	readonly exceptions: number;
};

type TSettlementPass = {
	readonly matched: number;
	readonly drafts: ReadonlyArray<TExceptionDraft>;
};

type TLineLookup = {
	readonly capture: TCaptureRecord | null;
	readonly reused: boolean;
};

const SIGNATURE_PREFIX = "settlement:";

const captureKey = (provider: string, txn: string, refund: boolean): string =>
	`${provider}|${txn}|${refund ? 1 : 0}`;

const loadSettledLines = async (tx: TTx): Promise<ReadonlyArray<TSettledLine>> =>
	tx
		.select({
			id: settlementLines.id,
			batchId: settlementLines.batchId,
			provider: settlementBatches.provider,
			providerTxnId: settlementLines.providerTxnId,
			orderRef: settlementLines.orderRef,
			gross: settlementLines.gross,
			fee: settlementLines.fee,
			payoutDate: settlementBatches.payoutDate,
		})
		.from(settlementLines)
		.innerJoin(settlementBatches, eq(settlementBatches.id, settlementLines.batchId))
		.orderBy(asc(settlementBatches.payoutDate), asc(settlementLines.batchId), asc(settlementLines.lineNo));

const memberIds = (members: ReadonlyArray<TMemberRef>, memberType: string): Set<string> =>
	new Set(
		A.filterMap(members, (member: TMemberRef): string | undefined =>
			member.memberType === memberType ? member.memberId : undefined,
		),
	);

const withDraft = (pass: TSettlementPass, draft: TExceptionDraft): TSettlementPass => ({
	...pass,
	drafts: A.append(pass.drafts, draft),
});

const settlementGroup = (
	line: TSettledLine,
	capture: TCaptureRecord,
	problems: ReadonlyArray<TExceptionDraft>,
	now: Date,
): TGroupInput => ({
	scope: MATCH_SCOPE.SETTLEMENT,
	tier: MATCH_TIER.REFERENCE,
	confidence: A.isEmpty(problems) ? ENGINE.CONFIDENCE_EXACT : ENGINE.CONFIDENCE_REFERENCE_DIFFERS,
	status: MATCH_STATUS.CONFIRMED,
	signature: `${SIGNATURE_PREFIX}${line.id}`,
	reasons: [{ code: REASON_CODE.REFERENCE_EXACT, params: { reference: line.providerTxnId } }],
	alternatives: [],
	statementAmount: line.gross,
	itemsAmount: capture.gross,
	members: [
		{ memberType: MEMBER_TYPE.SETTLEMENT_LINE, memberId: String(line.id), amount: line.gross },
		{ memberType: MEMBER_TYPE.CAPTURE, memberId: capture.memberId, amount: capture.gross },
	],
	now,
	actor: null,
});

export const runSettlementMatching = async (deps: TReconDeps, tx: TTx): Promise<TSettlementMatchSummary> => {
	const members = await activeMembers(tx, MATCH_SCOPE.SETTLEMENT);
	const usedLines = memberIds(members, MEMBER_TYPE.SETTLEMENT_LINE);
	const usedCaptures = memberIds(members, MEMBER_TYPE.CAPTURE);
	const captures = new Map(
		A.map(await loadCaptureRecords(tx), (record: TCaptureRecord): readonly [string, TCaptureRecord] => [
			captureKey(record.provider, record.providerTxnId, record.refund),
			record,
		]),
	);
	const lines = A.reject(await loadSettledLines(tx), (line: TSettledLine): boolean =>
		usedLines.has(String(line.id)),
	);
	const lookup = (line: TSettledLine): TLineLookup => {
		const capture = captures.get(captureKey(line.provider, line.providerTxnId, line.gross < 0)) ?? null;
		return { capture, reused: capture !== null && usedCaptures.has(capture.memberId) };
	};
	const settle = async (pass: TSettlementPass, line: TSettledLine): Promise<TSettlementPass> =>
		match(lookup(line))
			.with(
				{ capture: P.nullish },
				(): TSettlementPass => withDraft(pass, lineDraft(line, EXCEPTION_KIND.UNMATCHED)),
			)
			.with(
				{ reused: true },
				(): TSettlementPass => withDraft(pass, lineDraft(line, EXCEPTION_KIND.DUPLICATE)),
			)
			.with({ capture: P.nonNullable }, async (found): Promise<TSettlementPass> => {
				usedCaptures.add(found.capture.memberId);
				const problems = mismatchDrafts(line, found.capture);
				await insertGroup(tx, settlementGroup(line, found.capture, problems, deps.clock.now()));
				return { matched: pass.matched + 1, drafts: A.concat(pass.drafts, problems) };
			})
			.exhaustive();
	const outcome = await A.reduce(
		lines,
		Promise.resolve<TSettlementPass>({ matched: 0, drafts: [] }),
		async (previous: Promise<TSettlementPass>, line: TSettledLine): Promise<TSettlementPass> =>
			settle(await previous, line),
	);
	return { matched: outcome.matched, exceptions: await insertDrafts(tx, deps.clock.now(), outcome.drafts) };
};
