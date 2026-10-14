import { EXCEPTION_KIND, EXCEPTION_SUBJECT, type TExceptionWire } from "@lr/contracts";
import { match, P } from "ts-pattern";
import { formatDate, formatRupiah } from "../../lib/format";
import { COMMON_MESSAGE } from "../../messages/common/message";
import { EXCEPTIONS_MESSAGE } from "../../messages/exceptions/message";
import { PROVIDER_LABEL } from "../../messages/labels/message";

const FEE_SUFFIX = ":fee";

const providerOf = (row: TExceptionWire): string =>
	row.provider === null ? COMMON_MESSAGE.NONE : PROVIDER_LABEL[row.provider];
const referenceOf = (row: TExceptionWire): string => row.reference ?? COMMON_MESSAGE.NONE;

export const exceptionNarrative = (row: TExceptionWire): string =>
	match({ kind: row.kind, subject: row.subjectType, fee: row.subjectId.endsWith(FEE_SUFFIX) })
		.with({ kind: EXCEPTION_KIND.UNMATCHED, subject: EXCEPTION_SUBJECT.SETTLEMENT_LINE }, (): string =>
			EXCEPTIONS_MESSAGE.UNMATCHED_SETTLEMENT(providerOf(row), referenceOf(row), formatRupiah(row.amount)),
		)
		.with({ kind: EXCEPTION_KIND.UNMATCHED }, (): string =>
			EXCEPTIONS_MESSAGE.UNMATCHED_LINE(formatRupiah(row.difference), formatDate(row.ageBasisOn)),
		)
		.with({ kind: EXCEPTION_KIND.AMOUNT_MISMATCH, subject: EXCEPTION_SUBJECT.MATCH_GROUP }, (): string =>
			row.difference < 0
				? EXCEPTIONS_MESSAGE.MISMATCH_SHORT(referenceOf(row), formatRupiah(-row.difference))
				: EXCEPTIONS_MESSAGE.MISMATCH_OVER(referenceOf(row), formatRupiah(row.difference)),
		)
		.with({ kind: EXCEPTION_KIND.AMOUNT_MISMATCH, fee: true }, (): string =>
			EXCEPTIONS_MESSAGE.MISMATCH_FEE(providerOf(row), referenceOf(row), formatRupiah(row.amount)),
		)
		.with({ kind: EXCEPTION_KIND.AMOUNT_MISMATCH }, (): string =>
			EXCEPTIONS_MESSAGE.MISMATCH_GROSS(providerOf(row), referenceOf(row), formatRupiah(row.difference)),
		)
		.with({ kind: EXCEPTION_KIND.DUPLICATE, subject: EXCEPTION_SUBJECT.CAPTURE }, (): string =>
			EXCEPTIONS_MESSAGE.DUPLICATE_CAPTURE(referenceOf(row), formatRupiah(row.amount)),
		)
		.with({ kind: EXCEPTION_KIND.DUPLICATE, subject: EXCEPTION_SUBJECT.SETTLEMENT_LINE }, (): string =>
			EXCEPTIONS_MESSAGE.DUPLICATE_SETTLEMENT(providerOf(row), referenceOf(row)),
		)
		.with({ kind: EXCEPTION_KIND.DUPLICATE }, (): string =>
			EXCEPTIONS_MESSAGE.DUPLICATE_LINE(referenceOf(row)),
		)
		.with({ kind: EXCEPTION_KIND.LATE, subject: EXCEPTION_SUBJECT.SETTLEMENT_BATCH }, (): string =>
			EXCEPTIONS_MESSAGE.LATE_BATCH(referenceOf(row), formatDate(row.ageBasisOn)),
		)
		.with({ kind: EXCEPTION_KIND.LATE, subject: P.string }, (): string =>
			EXCEPTIONS_MESSAGE.LATE_CAPTURE(referenceOf(row), formatDate(row.ageBasisOn)),
		)
		.exhaustive();
