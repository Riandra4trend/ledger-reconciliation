export const API_COPY = {
	COMPANY: "PT Contoh Niaga Digital",
	ROLE_LEAD: "Finance lead",
	ROLE_RECEIVABLES: "Accounts receivable",
	ROLE_TREASURY: "Treasury",
	DEFAULT_ACTOR: "finance.demo",
} as const;

export const API_LOG_EVENT = {
	REQUEST: "http.request",
	REQUEST_FAILED: "http.request_failed",
	SERVER_STARTED: "server.started",
	SERVER_STOPPING: "server.stopping",
	RELAY_FAILED: "outbox.relay_failed",
} as const;
