import { API_COPY, createApp, createRelayer, DEMO_TEAM, openAppDatabase, type TApiDeps } from "@lr/api";
import {
	ACCOUNT_CODE,
	JOURNAL_KIND,
	PROVIDER,
	SOURCE_TYPE,
	type TProvider,
	wibEndOfDay,
} from "@lr/contracts";
import { LEDGER_MESSAGE, postJournal } from "@lr/ledger";
import { manualClock, type TLogger } from "@lr/shared";
import type { TDatabase } from "@lr/shared/db";
import { A } from "@mobily/ts-belt";
import { createClient } from "./client";
import { SCENARIO } from "./config";
import { teamDecisions } from "./decisions";
import { buildDeliveries } from "./deliveries";
import { buildPlan } from "./plan";
import { at, buildTimeline, type TStep } from "./timeline";

export type TSeedSecrets = Readonly<Record<TProvider, string>>;

export type TSeedResult = {
	readonly database: TDatabase;
	readonly payments: number;
	readonly deliveries: number;
	readonly steps: number;
};

const OPENING_KEY = "opening:2026-10";
const DAY_BEFORE = "2026-09-30";
const TOLERANCE_SECONDS = 300;

const postOpening = async (database: TDatabase, deps: TApiDeps): Promise<void> => {
	await postJournal(
		database.db,
		{
			kind: JOURNAL_KIND.OPENING_BALANCE,
			description: LEDGER_MESSAGE.OPENING_BALANCE,
			idempotencyKey: OPENING_KEY,
			effectiveAt: wibEndOfDay(DAY_BEFORE),
			source: { type: SOURCE_TYPE.OPENING, id: DAY_BEFORE },
			lines: [
				{ accountCode: ACCOUNT_CODE.BANK_OPERATING, amount: SCENARIO.OPENING_BALANCE },
				{ accountCode: ACCOUNT_CODE.OPENING_EQUITY, amount: -SCENARIO.OPENING_BALANCE },
			],
		},
		deps.clock,
	);
};

export const runSeed = async (secrets: TSeedSecrets, logger: TLogger): Promise<TSeedResult> => {
	const database = await openAppDatabase();
	const clock = manualClock(at(SCENARIO.FIRST_DAY, 6));
	const deps: TApiDeps = {
		database,
		clock,
		logger,
		secrets,
		toleranceSeconds: TOLERANCE_SECONDS,
		relayer: createRelayer(database, clock, logger),
		company: API_COPY.COMPANY,
		team: DEMO_TEAM,
	};
	await postOpening(database, deps);
	const client = createClient(createApp(deps));
	const plans = buildPlan();
	const deliveries = buildDeliveries(plans);
	const timeline = buildTimeline(plans, deliveries, secrets, teamDecisions());
	await A.reduce(timeline, Promise.resolve(), async (previous: Promise<void>, step: TStep): Promise<void> => {
		await previous;
		clock.set(step.at);
		await step.run(client);
		await deps.relayer.drain();
	});
	clock.set(new Date(SCENARIO.NOW));
	return { database, payments: A.length(plans), deliveries: A.length(deliveries), steps: A.length(timeline) };
};

export const DEMO_SECRETS_FOR_TESTS: TSeedSecrets = {
	[PROVIDER.QRIS]: "simulator-qris-secret-for-tests",
	[PROVIDER.VA]: "simulator-va-secret-for-tests",
	[PROVIDER.EWALLET]: "simulator-ewallet-secret-for-tests",
};
