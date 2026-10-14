import {
	EXCEPTION_KIND,
	EXCEPTION_STATUS,
	EXCEPTION_SUBJECT,
	PROVIDER,
	type TExceptionWire,
} from "@lr/contracts";
import { describe, expect, it } from "vitest";
import { exceptionNarrative } from "./narrative";

const base: TExceptionWire = {
	id: 1,
	kind: EXCEPTION_KIND.UNMATCHED,
	status: EXCEPTION_STATUS.OPEN,
	subjectType: EXCEPTION_SUBJECT.STATEMENT_LINE,
	subjectId: "12",
	provider: null,
	amount: 3_250_000,
	difference: 3_250_000,
	reference: null,
	detail: {},
	detectedAt: "2026-10-08T01:45:00.000Z",
	ageBasisOn: "2026-10-08",
	ageDays: 5,
	assignee: null,
	resolutionAction: null,
	resolutionNote: null,
	resolutionJournalId: null,
	resolvedAt: null,
	resolvedBy: null,
	options: [],
};

describe("exceptionNarrative", (): void => {
	it("tells what happened in one sentence for each kind of exception", (): void => {
		expect(exceptionNarrative(base)).toBe(
			"The bank shows Rp 3.250.000 on 8 Oct 2026 that no ledger item explains.",
		);
		expect(
			exceptionNarrative({
				...base,
				kind: EXCEPTION_KIND.LATE,
				subjectType: EXCEPTION_SUBJECT.SETTLEMENT_BATCH,
				reference: "QRS-20261009-01",
				ageBasisOn: "2026-10-10",
			}),
		).toBe("Settlement batch QRS-20261009-01 was due by 10 Oct 2026 and has not reached the bank.");
		expect(
			exceptionNarrative({
				...base,
				kind: EXCEPTION_KIND.AMOUNT_MISMATCH,
				subjectType: EXCEPTION_SUBJECT.SETTLEMENT_LINE,
				subjectId: "40:fee",
				provider: PROVIDER.QRIS,
				amount: 346,
				reference: "QRS-TX-20261005-0001",
			}),
		).toBe("QRIS Demo Acquirer charged Rp 346 more than the contracted fee on QRS-TX-20261005-0001.");
	});
});
