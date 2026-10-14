import { PGlite } from "@electric-sql/pglite";
import { drizzle, type PgliteDatabase } from "drizzle-orm/pglite";

export type TDb = PgliteDatabase<Record<string, never>>;
export type TTx = Parameters<Parameters<TDb["transaction"]>[0]>[0];
export type TExecutor = TDb | TTx;

export type TDatabase = {
	readonly client: PGlite;
	readonly db: TDb;
	readonly close: () => Promise<void>;
	readonly snapshot: () => Promise<Blob>;
};

export type TDatabaseOptions = {
	readonly dataDir?: string;
	readonly snapshot?: Blob;
};

const SESSION_SETUP = "set time zone 'UTC'";
const SNAPSHOT_COMPRESSION = "none";

export const openDatabase = async (options: TDatabaseOptions = {}): Promise<TDatabase> => {
	const client = await PGlite.create({
		...(options.dataDir === undefined ? {} : { dataDir: options.dataDir }),
		...(options.snapshot === undefined ? {} : { loadDataDir: options.snapshot }),
	});
	await client.exec(SESSION_SETUP);
	return {
		client,
		db: drizzle({ client }),
		close: async (): Promise<void> => {
			await client.close();
		},
		snapshot: (): Promise<Blob> => client.dumpDataDir(SNAPSHOT_COMPRESSION),
	};
};
