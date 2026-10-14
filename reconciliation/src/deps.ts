import type { TClock, TLogger } from "@lr/shared";
import type { TDb } from "@lr/shared/db";

export type TReconDeps = {
	readonly db: TDb;
	readonly clock: TClock;
	readonly logger: TLogger;
};

export const SYSTEM_ACTOR = "system";
