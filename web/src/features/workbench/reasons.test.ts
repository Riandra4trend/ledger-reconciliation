import { PROVIDER, REASON_CODE } from "@lr/contracts";
import { describe, expect, it } from "vitest";
import { reasonText } from "./reasons";

describe("reasonText", (): void => {
	it("explains a virtual account credit net of its fee", (): void => {
		expect(reasonText({ code: REASON_CODE.AMOUNT_NET_OF_FEE, params: { gross: 250_000, fee: 4_000 } })).toBe(
			"Credit equals the gross Rp 250.000 less the contracted fee of Rp 4.000",
		);
	});

	it("says which way a referenced credit differs", (): void => {
		expect(
			reasonText({ code: REASON_CODE.AMOUNT_DIFFERS, params: { difference: -7_500, expected: 1_000_000 } }),
		).toBe("Credit is Rp 7.500 short of the expected Rp 1.000.000");
	});

	it("names the provider and day of a cut-off window", (): void => {
		expect(
			reasonText({
				code: REASON_CODE.CUTOFF_WINDOW,
				params: { provider: PROVIDER.EWALLET, date: "2026-10-06", count: 13, expected: 5_167_307 },
			}),
		).toBe("13 Dompet Demo payments captured on 6 Oct 2026 (00:00 WIB cut-off) net to Rp 5.167.307");
	});

	it("describes window adjustments in whichever direction they went", (): void => {
		expect(
			reasonText({
				code: REASON_CODE.WINDOW_ADJUSTED,
				params: { added: 3, removed: 0, difference: 211_774 },
			}),
		).toContain("3 payments captured late on the previous day");
		expect(
			reasonText({
				code: REASON_CODE.WINDOW_ADJUSTED,
				params: { added: 0, removed: 1, difference: -59_100 },
			}),
		).toContain("1 late payment the provider left for its next payout");
		expect(
			reasonText({ code: REASON_CODE.WINDOW_ADJUSTED, params: { added: 1, removed: 2, difference: 100 } }),
		).toContain("1 payment carried in from the previous day and 2 left for the next payout");
	});

	it("reports the subset-sum search effort and an ambiguity honestly", (): void => {
		expect(reasonText({ code: REASON_CODE.SUBSET_SUM, params: { count: 3, explored: 1_250 } })).toBe(
			"3 unsettled payments add up to the credit; 1.250 combinations searched, fewest items first",
		);
		expect(reasonText({ code: REASON_CODE.AMBIGUOUS, params: { count: 2 } })).toBe(
			"2 explanations fit equally well; a person must choose",
		);
	});
});
