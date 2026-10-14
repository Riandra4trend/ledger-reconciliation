import type { TProvider } from "@lr/contracts";
import { PROVIDER_ADAPTERS, webhookPath } from "@lr/payments";

export type TClient = {
	readonly get: <T>(path: string) => Promise<T>;
	readonly post: <T>(path: string, body: unknown, actor?: string) => Promise<T>;
	readonly webhook: (provider: TProvider, body: string, signedAt: Date, secret: string) => Promise<number>;
};

const JSON_TYPE = "application/json";
const POST = "POST";
const HEADER = { CONTENT_TYPE: "content-type", ACTOR: "x-actor" } as const;
const SYSTEM_ACTOR = "simulator";

export class ESeedRequest extends Error {
	constructor(path: string, status: number, body: string) {
		super(`${path} ${status} ${body}`);
		this.name = "ESeedRequest";
	}
}

const ensure = async (path: string, response: Response): Promise<Response> => {
	if (response.status >= 400) {
		throw new ESeedRequest(path, response.status, await response.text());
	}
	return response;
};

export type TRequester = {
	readonly request: (path: string, init?: RequestInit) => Response | Promise<Response>;
};

export const createClient = (app: TRequester): TClient => ({
	get: async <T>(path: string): Promise<T> =>
		(await (await ensure(path, await app.request(path))).json()) as T,
	post: async <T>(path: string, body: unknown, actor: string = SYSTEM_ACTOR): Promise<T> =>
		(await (
			await ensure(
				path,
				await app.request(path, {
					method: POST,
					headers: { [HEADER.CONTENT_TYPE]: JSON_TYPE, [HEADER.ACTOR]: actor },
					body: JSON.stringify(body),
				}),
			)
		).json()) as T,
	webhook: async (provider: TProvider, body: string, signedAt: Date, secret: string): Promise<number> => {
		const path = webhookPath(provider);
		const headers = PROVIDER_ADAPTERS[provider].sign({ path, rawBody: body, secret, signedAt });
		const response = await app.request(path, { method: POST, headers: { ...headers }, body });
		return response.status;
	},
});
