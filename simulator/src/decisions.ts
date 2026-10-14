import {
	ACTION_PATH,
	API_PATH,
	EXCEPTION_KIND,
	EXCEPTION_SUBJECT,
	EXCEPTION_VIEW,
	MATCH_STATUS,
	MATCH_TIER,
	memberPath,
	RESOLUTION_ACTION,
	type TExceptionPageWire,
	type TExceptionWire,
	type TWorkbench,
	type TWorkbenchGroup,
	withQuery,
} from "@lr/contracts";
import { FEE_SUFFIX } from "@lr/reconciliation";
import { A } from "@mobily/ts-belt";
import type { TClient } from "./client";
import { SCENARIO } from "./config";
import { at, type TStep } from "./timeline";

const TEAM = { LEAD: "sari.wulandari", RECEIVABLES: "dimas.pratama", TREASURY: "ayu.lestari" } as const;
const NAME = { LEAD: "Sari Wulandari", RECEIVABLES: "Dimas Pratama", TREASURY: "Ayu Lestari" } as const;
const CONFIRM_SHARE = 0.6;
const DECISION_ORDER = 4;
const NOTE = {
	BANK_CHARGE: "Monthly account fee per the Bank Demo tariff",
	FEE_CLAIM: "Surcharge above the contracted 0.70% MDR; claim raised with the acquirer",
} as const;

const exceptions = (client: TClient): Promise<TExceptionPageWire> =>
	client.get<TExceptionPageWire>(
		withQuery(API_PATH.EXCEPTIONS, { view: EXCEPTION_VIEW.ACTIVE, limit: SCENARIO.EXCEPTION_PAGE }),
	);

const suggestedFuzzy = (workbench: TWorkbench): ReadonlyArray<TWorkbenchGroup> =>
	A.filter(
		workbench.groups,
		(group: TWorkbenchGroup): boolean =>
			group.tier === MATCH_TIER.FUZZY && group.status === MATCH_STATUS.SUGGESTED,
	);

const confirmSome = async (client: TClient): Promise<void> => {
	const workbench = await client.get<TWorkbench>(
		withQuery(API_PATH.WORKBENCH, { from: SCENARIO.FIRST_DAY, to: SCENARIO.STATEMENT_SPLIT }),
	);
	const fuzzy = suggestedFuzzy(workbench);
	const chosen = A.take(fuzzy, Math.round(A.length(fuzzy) * CONFIRM_SHARE));
	await A.reduce(
		chosen,
		Promise.resolve(),
		async (previous: Promise<void>, group: TWorkbenchGroup): Promise<void> => {
			await previous;
			await client.post(memberPath(API_PATH.MATCHES, group.id, ACTION_PATH.CONFIRM), {}, TEAM.RECEIVABLES);
		},
	);
};

const resolveFirst = async (
	client: TClient,
	pick: (row: TExceptionWire) => boolean,
	action: string,
	note: string,
	actor: string,
): Promise<void> => {
	const target = A.find((await exceptions(client)).items, pick);
	if (target !== undefined && target !== null) {
		await client.post(
			memberPath(API_PATH.EXCEPTIONS, target.id, ACTION_PATH.RESOLVE),
			{ action, note },
			actor,
		);
	}
};

const assignAll = async (
	client: TClient,
	pick: (row: TExceptionWire) => boolean,
	assignee: string,
): Promise<void> => {
	const targets = A.filter(
		(await exceptions(client)).items,
		(row: TExceptionWire): boolean => pick(row) && row.assignee === null,
	);
	await A.reduce(
		targets,
		Promise.resolve(),
		async (previous: Promise<void>, row: TExceptionWire): Promise<void> => {
			await previous;
			await client.post(memberPath(API_PATH.EXCEPTIONS, row.id, ACTION_PATH.ASSIGN), { assignee }, TEAM.LEAD);
		},
	);
};

const isAdminFee = (row: TExceptionWire): boolean =>
	row.subjectType === EXCEPTION_SUBJECT.STATEMENT_LINE && row.difference === -SCENARIO.ADMIN_FEE;
const isFeeVariance = (row: TExceptionWire): boolean => row.subjectId.endsWith(FEE_SUFFIX);
const isSettlementLine = (row: TExceptionWire): boolean =>
	row.kind === EXCEPTION_KIND.UNMATCHED && row.subjectType === EXCEPTION_SUBJECT.SETTLEMENT_LINE;
const ofKind =
	(kind: string): ((row: TExceptionWire) => boolean) =>
	(row: TExceptionWire): boolean =>
		row.kind === kind;

const step = (when: Date, run: (client: TClient) => Promise<void>): TStep => ({
	at: when,
	order: DECISION_ORDER,
	run,
});

export const teamDecisions = (): ReadonlyArray<TStep> => [
	step(at(SCENARIO.FIRST_REVIEW_DAY, 9, 10), confirmSome),
	step(
		at(SCENARIO.FIRST_REVIEW_DAY, 9, 40),
		(client): Promise<void> =>
			resolveFirst(client, isAdminFee, RESOLUTION_ACTION.RECORD_BANK_CHARGE, NOTE.BANK_CHARGE, TEAM.TREASURY),
	),
	step(
		at(SCENARIO.FIRST_REVIEW_DAY, 10, 5),
		(client): Promise<void> =>
			resolveFirst(client, isFeeVariance, RESOLUTION_ACTION.CLAIM_FROM_PROVIDER, NOTE.FEE_CLAIM, TEAM.LEAD),
	),
	step(
		at(SCENARIO.FIRST_REVIEW_DAY, 10, 20),
		(client): Promise<void> => assignAll(client, isSettlementLine, NAME.RECEIVABLES),
	),
	step(
		at(SCENARIO.SECOND_REVIEW_DAY, 8, 50),
		(client): Promise<void> => assignAll(client, ofKind(EXCEPTION_KIND.LATE), NAME.LEAD),
	),
	step(
		at(SCENARIO.SECOND_REVIEW_DAY, 8, 55),
		(client): Promise<void> => assignAll(client, ofKind(EXCEPTION_KIND.AMOUNT_MISMATCH), NAME.TREASURY),
	),
];

export const TEAM_ACTORS = TEAM;
