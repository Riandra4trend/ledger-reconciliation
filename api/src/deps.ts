import { PROVIDER, type TProvider, type TTeamMember } from "@lr/contracts";
import { installChartOfAccounts, LEDGER_MIGRATIONS } from "@lr/ledger";
import {
	ledgerPublisher,
	PAYMENT_MIGRATIONS,
	relayOutbox,
	type TPaymentsDeps,
	type TRelayResult,
} from "@lr/payments";
import { RECONCILIATION_MIGRATIONS, type TReconDeps } from "@lr/reconciliation";
import { serializeError, type TClock, type TLogger } from "@lr/shared";
import {
	applyMigrations,
	openDatabase,
	type TDatabase,
	type TDatabaseOptions,
	type TMigration,
} from "@lr/shared/db";
import { API_COPY, API_LOG_EVENT } from "./copy";

export type TRelayer = {
	readonly kick: () => void;
	readonly drain: () => Promise<TRelayResult>;
};

export type TApiDeps = {
	readonly database: TDatabase;
	readonly clock: TClock;
	readonly logger: TLogger;
	readonly secrets: Readonly<Record<TProvider, string>>;
	readonly toleranceSeconds: number;
	readonly relayer: TRelayer;
	readonly company: string;
	readonly team: ReadonlyArray<TTeamMember>;
};

export const ALL_MIGRATIONS: ReadonlyArray<TMigration> = [
	...LEDGER_MIGRATIONS,
	...PAYMENT_MIGRATIONS,
	...RECONCILIATION_MIGRATIONS,
];

export const openAppDatabase = async (options: TDatabaseOptions = {}): Promise<TDatabase> => {
	const database = await openDatabase(options);
	await applyMigrations(database.client, ALL_MIGRATIONS);
	await installChartOfAccounts(database.db);
	return database;
};

export const DEMO_TEAM: ReadonlyArray<TTeamMember> = [
	{ id: "sari.wulandari", name: "Sari Wulandari", role: API_COPY.ROLE_LEAD },
	{ id: "dimas.pratama", name: "Dimas Pratama", role: API_COPY.ROLE_RECEIVABLES },
	{ id: "ayu.lestari", name: "Ayu Lestari", role: API_COPY.ROLE_TREASURY },
];

export const createRelayer = (database: TDatabase, clock: TClock, logger: TLogger): TRelayer => {
	let tail: Promise<unknown> = Promise.resolve();
	const drain = (): Promise<TRelayResult> => {
		const pass = tail.then(
			(): Promise<TRelayResult> =>
				relayOutbox({ db: database.db, clock, logger }, ledgerPublisher(database.db, clock)),
		);
		tail = pass.catch((): null => null);
		return pass;
	};
	return {
		kick: (): void => {
			void drain().catch((error: unknown): void => {
				logger.error(API_LOG_EVENT.RELAY_FAILED, { err: serializeError(error) });
			});
		},
		drain,
	};
};

export const paymentsDeps = (deps: TApiDeps): TPaymentsDeps => ({
	db: deps.database.db,
	clock: deps.clock,
	logger: deps.logger,
	secrets: deps.secrets,
	toleranceSeconds: deps.toleranceSeconds,
});

export const reconDeps = (deps: TApiDeps): TReconDeps => ({
	db: deps.database.db,
	clock: deps.clock,
	logger: deps.logger,
});

export const secretsFrom = (
	qris: string,
	va: string,
	ewallet: string,
): Readonly<Record<TProvider, string>> => ({
	[PROVIDER.QRIS]: qris,
	[PROVIDER.VA]: va,
	[PROVIDER.EWALLET]: ewallet,
});
