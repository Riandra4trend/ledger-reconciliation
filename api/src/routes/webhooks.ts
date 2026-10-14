import { receiveWebhook, type TWebhookHeaders } from "@lr/payments";
import { A, D } from "@mobily/ts-belt";
import { Hono } from "hono";
import { paymentsDeps, type TApiDeps } from "../deps";
import type { TAppEnv } from "../middleware/request-context";

const POST = "POST";

const headersOf = (headers: Headers): TWebhookHeaders =>
	D.fromPairs(
		A.map([...headers.entries()], ([key, value]: [string, string]): readonly [string, string] => [
			key.toLowerCase(),
			value,
		]),
	);

export const webhookRoutes = (deps: TApiDeps): Hono<TAppEnv> =>
	new Hono<TAppEnv>().post("/:provider", async (c): Promise<Response> => {
		const rawBody = await c.req.text();
		const result = await receiveWebhook(paymentsDeps(deps), c.req.param("provider"), {
			method: POST,
			path: c.req.path,
			rawBody,
			headers: headersOf(c.req.raw.headers),
		});
		deps.relayer.kick();
		return c.json({ received: true, outcome: result.outcome, event_id: result.eventId });
	});
