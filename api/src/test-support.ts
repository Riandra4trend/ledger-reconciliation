import { installChartOfAccounts } from "@lr/ledger";
import { TEST_SECRETS, TOLERANCE_SECONDS } from "@lr/payments/testing";
import { silentLogger, type TManualClock } from "@lr/shared";
import { createTestDatabase } from "@lr/shared/testing";
import type { Hono } from "hono";
import { createApp } from "./app";
import { API_COPY } from "./copy";
import { ALL_MIGRATIONS, createRelayer, DEMO_TEAM, type TApiDeps } from "./deps";
import type { TAppEnv } from "./middleware/request-context";

export type TTestApi = {
	readonly app: Hono<TAppEnv>;
	readonly deps: TApiDeps;
};

export const createTestApi = async (clock: TManualClock): Promise<TTestApi> => {
	const database = await createTestDatabase(ALL_MIGRATIONS);
	await installChartOfAccounts(database.db);
	const deps: TApiDeps = {
		database,
		clock,
		logger: silentLogger,
		secrets: TEST_SECRETS,
		toleranceSeconds: TOLERANCE_SECONDS,
		relayer: createRelayer(database, clock, silentLogger),
		company: API_COPY.COMPANY,
		team: DEMO_TEAM,
	};
	return { app: createApp(deps), deps };
};

export const JSON_HEADERS = { "content-type": "application/json", "x-actor": "sari.wulandari" } as const;

export const postJson = (api: TTestApi, path: string, body: unknown): Promise<Response> =>
	Promise.resolve(
		api.app.request(path, { method: "POST", headers: JSON_HEADERS, body: JSON.stringify(body) }),
	);
