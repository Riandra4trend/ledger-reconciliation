export const REASON_MESSAGE = {
	REFERENCE_EXACT: (reference: string): string => `Reference ${reference} appears in the bank description`,
	AMOUNT_EXACT: "Amount matches the expected receipt exactly",
	AMOUNT_NET_OF_FEE: (gross: string, fee: string): string =>
		`Credit equals the gross ${gross} less the contracted fee of ${fee}`,
	AMOUNT_SHORT: (difference: string, expected: string): string =>
		`Credit is ${difference} short of the expected ${expected}`,
	AMOUNT_OVER: (difference: string, expected: string): string =>
		`Credit is ${difference} more than the expected ${expected}`,
	AMOUNT_WITHIN_TOLERANCE: (difference: string, tolerance: string): string =>
		`Off by ${difference}, inside the ${tolerance} rounding tolerance`,
	DATE_ON_TIME: "Booked on the expected date",
	DATE_IN_WINDOW: (days: number, window: number): string =>
		`Booked ${days} day${days === 1 ? "" : "s"} after the expected date, inside the ${window}-day window`,
	CUTOFF_WINDOW: (count: number, provider: string, date: string, expected: string): string =>
		`${count} ${provider} payments captured on ${date} (00:00 WIB cut-off) net to ${expected}`,
	WINDOW_ADDED: (added: number, difference: string): string =>
		`The ${difference} gap is explained by ${added} payment${added === 1 ? "" : "s"} captured late on the previous day, as a provider cut-off before midnight would cause`,
	WINDOW_REMOVED: (removed: number, difference: string): string =>
		`The ${difference} gap is explained by ${removed} late payment${removed === 1 ? "" : "s"} the provider left for its next payout`,
	WINDOW_BOTH: (added: number, removed: number, difference: string): string =>
		`The ${difference} gap is explained by ${added} payment${added === 1 ? "" : "s"} carried in from the previous day and ${removed} left for the next payout, as a provider cut-off before midnight would cause`,
	SUBSET_SUM: (count: number, explored: string): string =>
		`${count} unsettled payments add up to the credit; ${explored} combinations searched, fewest items first`,
	UNIQUE_CANDIDATE: "The only ledger item within the tolerance and date window",
	BEST_CANDIDATE: (count: number): string =>
		`Best of ${count} candidates within the tolerance and date window`,
	AMBIGUOUS: (count: number): string => `${count} explanations fit equally well; a person must choose`,
	MANUAL: (actor: string): string => `Matched by hand by ${actor}`,
	RESOLVED: "Closed by an exception resolution",
} as const;
