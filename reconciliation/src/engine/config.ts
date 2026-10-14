import { PROVIDER, type TProvider } from "@lr/contracts";

export const ENGINE = {
	AUTO_CONFIRM: 950,
	CONFIDENCE_EXACT: 1000,
	CONFIDENCE_NET_OF_FEE: 990,
	CONFIDENCE_WITHIN_TOLERANCE: 980,
	CONFIDENCE_REFERENCE_DIFFERS: 900,
	CONFIDENCE_WINDOW: 970,
	CONFIDENCE_WINDOW_ADJUSTED: 920,
	CONFIDENCE_SUBSET: 850,
	CONFIDENCE_AMBIGUOUS: 500,
	CONFIDENCE_FUZZY_FLOOR: 600,
	CONFIDENCE_FUZZY_SPAN: 300,
	AMBIGUITY_PENALTY: 200,
	SIZE_PENALTY: 25,
	TOLERANCE_PER_ITEM: 1,
	FUZZY_ABSOLUTE: 100,
	FUZZY_RELATIVE_BASIS_POINTS: 10,
	FUZZY_MARGIN: 0.1,
	FUZZY_AMOUNT_WEIGHT: 0.6,
	FUZZY_DATE_WEIGHT: 0.4,
	SUBSET_MAX_CANDIDATES: 24,
	SUBSET_MIN_SIZE: 2,
	SUBSET_MAX_SIZE: 5,
	SUBSET_MAX_NODES: 250_000,
	SUBSET_MAX_SOLUTIONS: 3,
	WINDOW_ADJUST_MAX_SIZE: 4,
	BOUNDARY_HOURS: 3,
	LEFTOVER_LOOKBACK_DAYS: 3,
	DATE_SLACK_DAYS: 1,
} as const;

export type TSettlementWindowSpec = {
	readonly pattern: RegExp;
	readonly businessDateOffsetDays: number;
};

export type TBankPattern = {
	readonly marker: RegExp;
	readonly window: TSettlementWindowSpec | null;
};

export const BANK_PATTERN: Readonly<Record<TProvider, TBankPattern>> = {
	[PROVIDER.QRIS]: {
		marker: /QRISDEMO/i,
		window: { pattern: /QRISDEMO STL QRS-(\d{8})-\d{2}/i, businessDateOffsetDays: 0 },
	},
	[PROVIDER.VA]: { marker: /\bVA\b/i, window: null },
	[PROVIDER.EWALLET]: {
		marker: /DOMPETDEMO/i,
		window: { pattern: /DOMPETDEMO STL (\d{8})/i, businessDateOffsetDays: -1 },
	},
};

export const REFERENCE_PATTERNS: ReadonlyArray<RegExp> = [
	/QRS-\d{8}-\d{2}/g,
	/DMP-STL-\d{8}/g,
	/\b\d{16}\b/g,
	/INV-\d{8}-\d{4}/g,
];
