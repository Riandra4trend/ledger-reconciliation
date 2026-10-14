import { withQuery } from "@lr/contracts";

export const ROUTE = {
	ROOT: "/",
	WORKBENCH: "/workbench",
	EXCEPTIONS: "/exceptions",
	JOURNALS: "/journals",
	REPORTS: "/reports",
	PAYMENTS: "/payments",
	IMPORTS: "/imports",
} as const;
export type TRoute = (typeof ROUTE)[keyof typeof ROUTE];

export const PARAM = {
	ID: "id",
	LINE: "line",
	STATE: "state",
	PERIOD: "period",
	KIND: "kind",
	VIEW: "view",
	ACCOUNT: "account",
	QUERY: "q",
	FROM: "from",
	TO: "to",
	STATUS: "status",
	PROVIDER: "provider",
	PAGE: "page",
	TAB: "tab",
} as const;

export const journalLink = (id: number): string => withQuery(ROUTE.JOURNALS, { [PARAM.ID]: id });
export const exceptionLink = (id: number): string => withQuery(ROUTE.EXCEPTIONS, { [PARAM.ID]: id });
export const accountJournalsLink = (account: string, to?: string, from?: string): string =>
	withQuery(ROUTE.JOURNALS, { [PARAM.ACCOUNT]: account, [PARAM.FROM]: from, [PARAM.TO]: to });
export const workbenchLineLink = (lineId: string): string =>
	withQuery(ROUTE.WORKBENCH, { [PARAM.LINE]: lineId });
