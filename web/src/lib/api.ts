import type { TApiErrorBody } from "@lr/contracts";
import { CLIENT_ERROR } from "./client-error";
import { CURRENT_USER } from "./session";

export { CLIENT_ERROR };

export class EApiError extends Error {
	readonly code: string;
	readonly status: number;
	readonly requestId: string | null;
	readonly details: unknown;

	constructor(code: string, status: number, requestId: string | null, details: unknown) {
		super(code);
		this.name = "EApiError";
		this.code = code;
		this.status = status;
		this.requestId = requestId;
		this.details = details;
	}
}

const HEADER = { CONTENT_TYPE: "content-type", ACTOR: "x-actor", REQUEST_ID: "x-request-id" } as const;
const JSON_TYPE = "application/json";
const METHOD = { GET: "GET", POST: "POST" } as const;

const isErrorBody = (value: unknown): value is TApiErrorBody =>
	typeof value === "object" && value !== null && "error" in value;

const send = async <T>(path: string, init: RequestInit): Promise<T> => {
	const response = await fetch(path, init).catch((): null => null);
	if (response === null) {
		throw new EApiError(CLIENT_ERROR.NETWORK, 0, null, null);
	}
	const body: unknown = await response.json().catch((): null => null);
	if (response.ok) {
		return body as T;
	}
	const requestId = response.headers.get(HEADER.REQUEST_ID);
	throw isErrorBody(body)
		? new EApiError(body.error.code, response.status, body.error.request_id, body.error.details)
		: new EApiError(CLIENT_ERROR.UNEXPECTED, response.status, requestId, null);
};

export const apiGet = <T>(path: string): Promise<T> => send<T>(path, { method: METHOD.GET });

export const apiPost = <T>(path: string, body: unknown): Promise<T> =>
	send<T>(path, {
		method: METHOD.POST,
		headers: { [HEADER.CONTENT_TYPE]: JSON_TYPE, [HEADER.ACTOR]: CURRENT_USER.id },
		body: JSON.stringify(body),
	});

export { withQuery } from "@lr/contracts";
