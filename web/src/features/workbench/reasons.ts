import { isProvider, REASON_CODE, type TReason } from "@lr/contracts";
import { match } from "ts-pattern";
import { formatDate, formatNumber, formatRupiah } from "../../lib/format";
import { PROVIDER_LABEL } from "../../messages/labels/message";
import { REASON_MESSAGE } from "../../messages/reasons/message";

const numberParam = (reason: TReason, key: string): number => Number(reason.params[key] ?? 0);
const textParam = (reason: TReason, key: string): string => String(reason.params[key] ?? "");
const rupiahParam = (reason: TReason, key: string): string => formatRupiah(numberParam(reason, key));

const PARAM = {
	REFERENCE: "reference",
	GROSS: "gross",
	FEE: "fee",
	DIFFERENCE: "difference",
	EXPECTED: "expected",
	TOLERANCE: "tolerance",
	DAYS: "days",
	WINDOW: "window",
	COUNT: "count",
	PROVIDER: "provider",
	DATE: "date",
	ADDED: "added",
	REMOVED: "removed",
	EXPLORED: "explored",
	ACTOR: "actor",
	ACTION: "action",
} as const;

const providerName = (value: string): string => (isProvider(value) ? PROVIDER_LABEL[value] : value);

const windowText = (reason: TReason): string => {
	const added = numberParam(reason, PARAM.ADDED);
	const removed = numberParam(reason, PARAM.REMOVED);
	const gap = formatRupiah(Math.abs(numberParam(reason, PARAM.DIFFERENCE)));
	return match({ added: added > 0, removed: removed > 0 })
		.with({ added: true, removed: true }, (): string => REASON_MESSAGE.WINDOW_BOTH(added, removed, gap))
		.with({ added: true }, (): string => REASON_MESSAGE.WINDOW_ADDED(added, gap))
		.otherwise((): string => REASON_MESSAGE.WINDOW_REMOVED(removed, gap));
};

export const reasonText = (reason: TReason): string =>
	match(reason.code)
		.with(REASON_CODE.REFERENCE_EXACT, (): string =>
			REASON_MESSAGE.REFERENCE_EXACT(textParam(reason, PARAM.REFERENCE)),
		)
		.with(REASON_CODE.AMOUNT_EXACT, (): string => REASON_MESSAGE.AMOUNT_EXACT)
		.with(REASON_CODE.AMOUNT_NET_OF_FEE, (): string =>
			REASON_MESSAGE.AMOUNT_NET_OF_FEE(rupiahParam(reason, PARAM.GROSS), rupiahParam(reason, PARAM.FEE)),
		)
		.with(REASON_CODE.AMOUNT_DIFFERS, (): string =>
			numberParam(reason, PARAM.DIFFERENCE) < 0
				? REASON_MESSAGE.AMOUNT_SHORT(
						formatRupiah(-numberParam(reason, PARAM.DIFFERENCE)),
						rupiahParam(reason, PARAM.EXPECTED),
					)
				: REASON_MESSAGE.AMOUNT_OVER(
						rupiahParam(reason, PARAM.DIFFERENCE),
						rupiahParam(reason, PARAM.EXPECTED),
					),
		)
		.with(REASON_CODE.AMOUNT_WITHIN_TOLERANCE, (): string =>
			REASON_MESSAGE.AMOUNT_WITHIN_TOLERANCE(
				rupiahParam(reason, PARAM.DIFFERENCE),
				rupiahParam(reason, PARAM.TOLERANCE),
			),
		)
		.with(REASON_CODE.DATE_IN_WINDOW, (): string =>
			numberParam(reason, PARAM.DAYS) <= 0
				? REASON_MESSAGE.DATE_ON_TIME
				: REASON_MESSAGE.DATE_IN_WINDOW(numberParam(reason, PARAM.DAYS), numberParam(reason, PARAM.WINDOW)),
		)
		.with(REASON_CODE.CUTOFF_WINDOW, (): string =>
			REASON_MESSAGE.CUTOFF_WINDOW(
				numberParam(reason, PARAM.COUNT),
				providerName(textParam(reason, PARAM.PROVIDER)),
				formatDate(textParam(reason, PARAM.DATE)),
				rupiahParam(reason, PARAM.EXPECTED),
			),
		)
		.with(REASON_CODE.WINDOW_ADJUSTED, (): string => windowText(reason))
		.with(REASON_CODE.SUBSET_SUM, (): string =>
			REASON_MESSAGE.SUBSET_SUM(
				numberParam(reason, PARAM.COUNT),
				formatNumber(numberParam(reason, PARAM.EXPLORED)),
			),
		)
		.with(REASON_CODE.UNIQUE_CANDIDATE, (): string =>
			numberParam(reason, PARAM.COUNT) <= 1
				? REASON_MESSAGE.UNIQUE_CANDIDATE
				: REASON_MESSAGE.BEST_CANDIDATE(numberParam(reason, PARAM.COUNT)),
		)
		.with(REASON_CODE.AMBIGUOUS, (): string => REASON_MESSAGE.AMBIGUOUS(numberParam(reason, PARAM.COUNT)))
		.with(REASON_CODE.MANUAL, (): string =>
			reason.params[PARAM.ACTION] === undefined
				? REASON_MESSAGE.MANUAL(textParam(reason, PARAM.ACTOR))
				: REASON_MESSAGE.RESOLVED,
		)
		.exhaustive();
