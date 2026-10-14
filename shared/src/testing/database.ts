import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { openDatabase, type TDatabase } from "../db/client";
import { applyMigrations, type TMigration } from "../db/migrate";
import { canonicalJson, sha256Hex } from "../hash";

const CACHE_DIR = join(process.cwd(), "node_modules", ".cache", "lr-pglite");
const KEY_LENGTH = 16;
const SNAPSHOT_EXTENSION = ".tar";

const snapshotPath = (migrations: ReadonlyArray<TMigration>): string =>
	join(CACHE_DIR, `${sha256Hex(canonicalJson(migrations)).slice(0, KEY_LENGTH)}${SNAPSHOT_EXTENSION}`);

const writeSnapshot = async (database: TDatabase, path: string): Promise<void> => {
	const blob = await database.snapshot();
	mkdirSync(CACHE_DIR, { recursive: true });
	const temporary = `${path}.${process.pid}.tmp`;
	writeFileSync(temporary, Buffer.from(await blob.arrayBuffer()));
	renameSync(temporary, path);
};

export const createTestDatabase = async (migrations: ReadonlyArray<TMigration>): Promise<TDatabase> => {
	const path = snapshotPath(migrations);
	if (existsSync(path)) {
		return openDatabase({ snapshot: new Blob([readFileSync(path)]) });
	}
	const database = await openDatabase();
	await applyMigrations(database.client, migrations);
	await writeSnapshot(database, path);
	return database;
};
