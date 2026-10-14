import type { PGlite } from "@electric-sql/pglite";
import { A } from "@mobily/ts-belt";
import { sha256Hex } from "../hash";

export type TMigration = {
	readonly id: string;
	readonly sql: string;
};

type TAppliedRow = {
	readonly id: string;
	readonly checksum: string;
};

const CREATE_LEDGER_OF_MIGRATIONS = `
create table if not exists schema_migrations (
	id text primary key,
	checksum text not null,
	applied_at timestamptz not null default now()
)`;
const SELECT_APPLIED = "select id, checksum from schema_migrations";
const INSERT_APPLIED = "insert into schema_migrations (id, checksum) values ($1, $2)";

export class EMigrationChanged extends Error {
	constructor(id: string) {
		super(id);
		this.name = "EMigrationChanged";
	}
}

const applyOne = async (
	client: PGlite,
	applied: ReadonlyArray<TAppliedRow>,
	migration: TMigration,
): Promise<boolean> => {
	const checksum = sha256Hex(migration.sql);
	const existing = A.find(applied, (row: TAppliedRow): boolean => row.id === migration.id) ?? null;
	if (existing !== null && existing.checksum !== checksum) {
		throw new EMigrationChanged(migration.id);
	}
	if (existing !== null) {
		return false;
	}
	await client.transaction(async (tx): Promise<void> => {
		await tx.exec(migration.sql);
		await tx.query(INSERT_APPLIED, [migration.id, checksum]);
	});
	return true;
};

export const applyMigrations = async (
	client: PGlite,
	migrations: ReadonlyArray<TMigration>,
): Promise<ReadonlyArray<string>> => {
	await client.exec(CREATE_LEDGER_OF_MIGRATIONS);
	const applied = (await client.query<TAppliedRow>(SELECT_APPLIED)).rows;
	return A.reduce(
		migrations,
		Promise.resolve<ReadonlyArray<string>>([]),
		async (
			previous: Promise<ReadonlyArray<string>>,
			migration: TMigration,
		): Promise<ReadonlyArray<string>> => {
			const done = await previous;
			const ran = await applyOne(client, applied, migration);
			return ran ? A.append(done, migration.id) : done;
		},
	);
};
