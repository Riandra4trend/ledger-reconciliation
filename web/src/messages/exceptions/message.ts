export const EXCEPTIONS_MESSAGE = {
	TITLE: "Exceptions inbox",
	DESCRIPTION:
		"Every item the engine could not settle on its own. Assign it, choose a resolution, check the adjusting journal it will post, then resolve.",
	KIND_FILTER: "Filter by kind",
	VIEW: "Show",
	VIEW_ACTIVE: "Open and assigned",
	VIEW_RESOLVED: "Resolved",
	VIEW_ALL: "All",
	ALL_KINDS: "All kinds",
	LIST_TITLE: "Exceptions",
	LIST_SUBTITLE: (count: number): string => `${count} in this view`,
	EMPTY: "No exceptions in this view. New ones appear after each matching run.",
	EMPTY_TITLE: "Inbox clear",
	UNASSIGNED: "Unassigned",
	AGE: (days: number): string => (days === 0 ? "Today" : `${days} day${days === 1 ? "" : "s"} old`),
	DETAIL_EMPTY: "Select an exception to see what happened and how to resolve it.",
	DETAIL_EMPTY_TITLE: "No exception selected",
	WHAT_HAPPENED: "What happened",
	FACTS_PROVIDER: "Provider",
	FACTS_REFERENCE: "Reference",
	FACTS_SUBJECT: "Source",
	FACTS_DUE: "Due or booked",
	FACTS_DETECTED: "Detected",
	FACTS_ASSIGNEE: "Assignee",
	FACTS_AGE: "Age",
	ASSIGN: "Assign",
	ASSIGN_TO: "Assign to",
	RESOLUTION: "Resolution",
	PREVIEW: "Journal that will be posted",
	NOTE: "Note for the audit trail",
	NOTE_PLACEHOLDER: "Optional, for example the provider ticket number",
	RESOLVE: "Resolve and post journal",
	RESOLVED_WITH: "Resolved with",
	RESOLVED_BY: (actor: string, when: string): string => `by ${actor} on ${when}`,
	VIEW_JOURNAL: "Open the adjusting journal",
	UNMATCHED_LINE: (amount: string, date: string): string =>
		`The bank shows ${amount} on ${date} that no ledger item explains.`,
	UNMATCHED_SETTLEMENT: (provider: string, reference: string, amount: string): string =>
		`${provider} settled ${reference} for ${amount}, but no payment webhook ever reported it, so the ledger never captured it.`,
	MISMATCH_SHORT: (reference: string, difference: string): string =>
		`The bank credit for ${reference} is ${difference} short of the expected net amount.`,
	MISMATCH_OVER: (reference: string, difference: string): string =>
		`The bank credit for ${reference} is ${difference} more than the expected net amount.`,
	MISMATCH_FEE: (provider: string, reference: string, difference: string): string =>
		`${provider} charged ${difference} more than the contracted fee on ${reference}.`,
	MISMATCH_GROSS: (provider: string, reference: string, difference: string): string =>
		`${provider} settled ${reference} for a gross amount that differs from the captured payment by ${difference}.`,
	DUPLICATE_LINE: (reference: string): string =>
		`The bank credited ${reference} a second time on the statement.`,
	DUPLICATE_CAPTURE: (reference: string, amount: string): string =>
		`The customer paid order ${reference} twice; ${amount} is held as customer credit.`,
	DUPLICATE_SETTLEMENT: (provider: string, reference: string): string =>
		`${provider} listed transaction ${reference} twice in its settlement report.`,
	LATE_BATCH: (reference: string, date: string): string =>
		`Settlement batch ${reference} was due by ${date} and has not reached the bank.`,
	LATE_CAPTURE: (reference: string, date: string): string =>
		`Payment ${reference} should have been settled by ${date} and has not been.`,
} as const;
