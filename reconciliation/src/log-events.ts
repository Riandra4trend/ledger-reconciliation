export const RECON_LOG_EVENT = {
	STATEMENT_IMPORTED: "reconciliation.statement_imported",
	SETTLEMENT_IMPORTED: "reconciliation.settlement_imported",
	MATCHING_RUN: "reconciliation.matching_run",
	MATCH_CONFIRMED: "reconciliation.match_confirmed",
	MATCH_REJECTED: "reconciliation.match_rejected",
	EXCEPTION_ASSIGNED: "reconciliation.exception_assigned",
	EXCEPTION_RESOLVED: "reconciliation.exception_resolved",
} as const;
