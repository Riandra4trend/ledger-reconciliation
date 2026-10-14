import type { THealth } from "@lr/contracts";
import { APP_VERSION, SERVICE } from "@lr/shared";
import { sql } from "drizzle-orm";
import { Hono } from "hono";
import type { TApiDeps } from "../deps";
import type { TAppEnv } from "../middleware/request-context";

export const HEALTH_STATUS = {
	OK: "ok",
	DEGRADED: "degraded",
} as const;

export const healthRoutes = (deps: TApiDeps): Hono<TAppEnv> =>
	new Hono<TAppEnv>().get("/", async (c): Promise<Response> => {
		const database = await deps.database.db
			.execute(sql`select 1`)
			.then((): string => HEALTH_STATUS.OK)
			.catch((): string => HEALTH_STATUS.DEGRADED);
		const body: THealth = {
			status: database === HEALTH_STATUS.OK ? HEALTH_STATUS.OK : HEALTH_STATUS.DEGRADED,
			service: SERVICE.API,
			version: APP_VERSION,
			time: deps.clock.now().toISOString(),
			database,
		};
		return c.json(body, database === HEALTH_STATUS.OK ? 200 : 503);
	});
