import {
	ITEM_KIND,
	MATCH_STATUS,
	MATCH_TIER,
	PROVIDER,
	REASON_CODE,
	type TWorkbenchGroup,
	type TWorkbenchItem,
} from "@lr/contracts";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { MatchDetails } from "./match-details";

const ITEM: TWorkbenchItem = {
	id: "batch:QRS-20261007-01",
	kind: ITEM_KIND.SETTLEMENT_BATCH,
	provider: PROVIDER.QRIS,
	label: "QRS-20261007-01",
	references: ["QRS-20261007-01"],
	expectedAmount: 7_003_621,
	grossAmount: 7_053_000,
	feeAmount: 49_379,
	occurredAt: "2026-10-07T17:00:00.000Z",
	expectedOn: "2026-10-08",
	windowEnd: "2026-10-10",
	groupId: 9,
	late: false,
};

const GROUP: TWorkbenchGroup = {
	id: 9,
	tier: MATCH_TIER.REFERENCE,
	status: MATCH_STATUS.SUGGESTED,
	confidence: 900,
	reasons: [
		{ code: REASON_CODE.REFERENCE_EXACT, params: { reference: "QRS-20261007-01" } },
		{ code: REASON_CODE.AMOUNT_DIFFERS, params: { difference: -7_500, expected: 7_003_621 } },
	],
	alternatives: [],
	statementAmount: 6_996_121,
	itemsAmount: 7_003_621,
	difference: -7_500,
	journalId: null,
	itemIds: [ITEM.id],
	lineIds: ["57"],
};

afterEach(cleanup);

describe("MatchDetails", (): void => {
	it("shows the tier, the confidence, every reason and the difference a person must decide on", (): void => {
		render(<MatchDetails group={GROUP} items={[ITEM]} alternatives={[]} />);
		expect(screen.getByText("Exact reference")).toBeTruthy();
		expect(screen.getByRole("meter").getAttribute("value")).toBe("900");
		expect(screen.getByText("Reference QRS-20261007-01 appears in the bank description")).toBeTruthy();
		expect(screen.getByText("Credit is Rp 7.500 short of the expected Rp 7.003.621")).toBeTruthy();
		expect(screen.getByText("-Rp 7.500")).toBeTruthy();
	});
});
