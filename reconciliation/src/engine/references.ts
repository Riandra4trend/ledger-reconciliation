import { addDays, type TProvider } from "@lr/contracts";
import { A, D } from "@mobily/ts-belt";
import { BANK_PATTERN, REFERENCE_PATTERNS, type TBankPattern } from "./config";

export type TSettlementWindow = {
	readonly provider: TProvider;
	readonly businessDate: string;
};

const COMPACT_DATE = /^(\d{4})(\d{2})(\d{2})$/;

export const extractReferences = (description: string): ReadonlyArray<string> =>
	A.uniq(
		A.flat(
			A.map(REFERENCE_PATTERNS, (pattern: RegExp): ReadonlyArray<string> => description.match(pattern) ?? []),
		),
	);

export const detectProvider = (description: string): TProvider | null =>
	(A.find(D.toPairs(BANK_PATTERN), ([, pattern]: readonly [string, TBankPattern]): boolean =>
		pattern.marker.test(description),
	)?.[0] as TProvider | undefined) ?? null;

const isoFromCompact = (compact: string): string | null => {
	const found = COMPACT_DATE.exec(compact);
	return found === null ? null : `${found[1]}-${found[2]}-${found[3]}`;
};

export const settlementWindowOf = (description: string): TSettlementWindow | null => {
	const provider = detectProvider(description);
	const spec = provider === null ? null : BANK_PATTERN[provider].window;
	const compact = spec?.pattern.exec(description)?.[1];
	const date = compact === undefined ? null : isoFromCompact(compact);
	return provider === null || spec === null || spec === undefined || date === null
		? null
		: { provider, businessDate: addDays(date, spec.businessDateOffsetDays) };
};
