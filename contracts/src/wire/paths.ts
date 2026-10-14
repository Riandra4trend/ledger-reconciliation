import { D } from "@mobily/ts-belt";

export const API_PATH = {
	HEALTH: "/health",
	META: "/api/meta",
	WORKBENCH: "/api/workbench",
	RUN: "/api/reconciliation/run",
	MATCHES: "/api/matches",
	EXCEPTIONS: "/api/exceptions",
	JOURNALS: "/api/journals",
	ACCOUNTS: "/api/accounts",
	CASH: "/api/reports/cash-position",
	FEES: "/api/reports/fees",
	AGEING: "/api/reports/ageing",
	PAYMENTS: "/api/payments",
	WEBHOOK_STATS: "/api/webhooks/stats",
	IMPORTS: "/api/imports",
	IMPORT_STATEMENT: "/api/imports/statements",
	IMPORT_SETTLEMENT: "/api/imports/settlements",
} as const;

export const ACTION_PATH = {
	CONFIRM: "confirm",
	REJECT: "reject",
	ASSIGN: "assign",
	RESOLVE: "resolve",
	REVERSE: "reverse",
} as const;

export type TQueryValue = string | number | undefined;

const SEPARATOR = "/";
const QUERY_MARK = "?";

export const memberPath = (base: string, id: number | string, action?: string): string =>
	action === undefined ? `${base}${SEPARATOR}${id}` : `${base}${SEPARATOR}${id}${SEPARATOR}${action}`;

export const withQuery = (path: string, query: Readonly<Record<string, TQueryValue>>): string => {
	const present = D.filter(query, (value: TQueryValue): boolean => value !== undefined && value !== "");
	const text = new URLSearchParams(D.map(present, String)).toString();
	return text.length === 0 ? path : `${path}${QUERY_MARK}${text}`;
};
