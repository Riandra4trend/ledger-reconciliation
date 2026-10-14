import { MATCH_TIER, PROVIDER, REASON_CODE } from "@lr/contracts";
import { A } from "@mobily/ts-belt";
import { describe, expect, it } from "vitest";
import { runEngine } from "./engine";
import { batchItem, captureItem, statementLine } from "./fixtures";
import { matchSignature } from "./proposal";
import type { TEngineItem, TEngineLine, TEngineResult, TProposal, TReason } from "./types";

const run = (
	lines: ReadonlyArray<TEngineLine>,
	items: ReadonlyArray<TEngineItem>,
	rejected: ReadonlyArray<string> = [],
): TEngineResult => runEngine({ lines, items, consumedReferences: [], rejectedSignatures: rejected });

const codes = (proposal: TProposal | undefined): ReadonlyArray<string> =>
	A.map(proposal?.reasons ?? [], (reason: TReason): string => reason.code);

const VA_A = "7770100000000042";
const VA_B = "7770100000000077";

describe("reference tier", (): void => {
	it("confirms a settlement batch named in the bank description", (): void => {
		const result = run(
			[statementLine("L1", "2026-10-02", 1_234_500, "QRISDEMO STL QRS-20261001-01")],
			[batchItem("QRS-20261001-01", PROVIDER.QRIS, 1_234_500, "2026-10-02")],
		);
		expect(result.proposals[0]).toMatchObject({
			tier: MATCH_TIER.REFERENCE,
			confidence: 1000,
			autoConfirm: true,
		});
	});

	it("explains a virtual account credit as the gross less the contracted fee", (): void => {
		const item = captureItem({
			id: "va-1",
			provider: PROVIDER.VA,
			gross: 250_000,
			at: "2026-10-02T03:00:00Z",
			references: [VA_A],
		});
		const result = run([statementLine("L1", "2026-10-02", 246_000, `TRF VA ${VA_A} ANDI W`)], [item]);
		expect(codes(result.proposals[0])).toEqual([REASON_CODE.REFERENCE_EXACT, REASON_CODE.AMOUNT_NET_OF_FEE]);
		expect(result.proposals[0]?.autoConfirm).toBe(true);
	});

	it("pairs a short-paid batch by reference but leaves it for a person to confirm", (): void => {
		const result = run(
			[statementLine("L1", "2026-10-03", 992_500, "QRISDEMO STL QRS-20261002-01")],
			[batchItem("QRS-20261002-01", PROVIDER.QRIS, 1_000_000, "2026-10-03")],
		);
		expect(result.proposals[0]).toMatchObject({ difference: -7_500, autoConfirm: false });
		expect(codes(result.proposals[0])).toContain(REASON_CODE.AMOUNT_DIFFERS);
	});

	it("flags a second credit for an already matched reference as a duplicate", (): void => {
		const item = captureItem({
			id: "va-2",
			provider: PROVIDER.VA,
			gross: 250_000,
			at: "2026-10-02T03:00:00Z",
			references: [VA_A],
		});
		const lines = [
			statementLine("L1", "2026-10-02", 246_000, `TRF VA ${VA_A}`),
			statementLine("L2", "2026-10-02", 246_000, `TRF VA ${VA_A}`),
		];
		const result = run(lines, [item]);
		expect(A.map(result.proposals, (proposal): ReadonlyArray<string> => proposal.lineIds)).toEqual([["L1"]]);
		expect(result.duplicates).toEqual([{ lineId: "L2", reference: VA_A }]);
		expect(result.unmatchedLineIds).toEqual([]);
	});
});

const walletDay = (): ReadonlyArray<TEngineItem> => [
	captureItem({ id: "ew-1", provider: PROVIDER.EWALLET, gross: 87_500, at: "2026-10-02T10:00:00+07:00" }),
	captureItem({ id: "ew-2", provider: PROVIDER.EWALLET, gross: 120_000, at: "2026-10-02T14:00:00+07:00" }),
	captureItem({ id: "ew-3", provider: PROVIDER.EWALLET, gross: 45_000, at: "2026-10-02T20:00:00+07:00" }),
];

describe("cut-off window rule", (): void => {
	it("matches one bank credit to every payment in the provider window, net of fees", (): void => {
		const result = run([statementLine("L1", "2026-10-03", 248_712, "DOMPETDEMO STL 20261003")], walletDay());
		expect(result.proposals[0]).toMatchObject({ tier: MATCH_TIER.RULE, autoConfirm: true, difference: 0 });
		expect(result.proposals[0]?.itemIds).toEqual(["ew-1", "ew-2", "ew-3"]);
	});

	it("explains a different provider cut-off by moving boundary payments between windows", (): void => {
		const items = [
			...walletDay(),
			captureItem({
				id: "ew-late",
				provider: PROVIDER.EWALLET,
				gross: 60_000,
				at: "2026-10-02T23:30:00+07:00",
			}),
			captureItem({
				id: "ew-prev",
				provider: PROVIDER.EWALLET,
				gross: 40_000,
				at: "2026-10-01T23:40:00+07:00",
			}),
		];
		const result = run([statementLine("L1", "2026-10-03", 288_112, "DOMPETDEMO STL 20261003")], items);
		const proposal = result.proposals[0];
		expect(proposal).toMatchObject({ tier: MATCH_TIER.SUBSET, autoConfirm: false, difference: 0 });
		expect(A.sort(proposal?.itemIds ?? [], (a, b): number => a.localeCompare(b))).toEqual([
			"ew-1",
			"ew-2",
			"ew-3",
			"ew-prev",
		]);
		expect(codes(proposal)).toContain(REASON_CODE.WINDOW_ADJUSTED);
	});
});

describe("fuzzy tier", (): void => {
	it("suggests the single capture whose net amount and date fit a credit without a reference", (): void => {
		const item = captureItem({
			id: "va-3",
			provider: PROVIDER.VA,
			gross: 300_000,
			at: "2026-10-04T02:00:00Z",
			references: [VA_B],
		});
		const result = run([statementLine("L1", "2026-10-04", 296_000, "TRF VA PEMBAYARAN")], [item]);
		expect(result.proposals[0]).toMatchObject({
			tier: MATCH_TIER.FUZZY,
			autoConfirm: false,
			confidence: 900,
		});
	});

	it("shows equally good candidates side by side instead of choosing one", (): void => {
		const items = [
			captureItem({ id: "va-4", provider: PROVIDER.VA, gross: 300_000, at: "2026-10-04T02:00:00Z" }),
			captureItem({ id: "va-5", provider: PROVIDER.VA, gross: 300_000, at: "2026-10-04T05:00:00Z" }),
		];
		const result = run([statementLine("L1", "2026-10-04", 296_000, "TRF VA PEMBAYARAN")], items);
		expect(codes(result.proposals[0])).toContain(REASON_CODE.AMBIGUOUS);
		expect(result.proposals[0]?.alternatives).toEqual([["va-5"]]);
	});
});

describe("batch settlement by bounded subset-sum", (): void => {
	const grosses = [
		55_000, 72_500, 99_000, 150_000, 18_000, 230_000, 64_000, 81_500, 120_000, 47_500, 210_000, 33_000,
	];
	const captures = A.mapWithIndex(
		grosses,
		(index, gross): TEngineItem =>
			captureItem({
				id: `q-${index}`,
				provider: PROVIDER.QRIS,
				gross,
				at: `2026-10-05T0${index % 9}:15:00+07:00`,
			}),
	);

	it("finds the three payments a single credit settles among twelve candidates", (): void => {
		const result = run([statementLine("L1", "2026-10-06", 333_151, "QRISDEMO SETTLEMENT MANUAL")], captures);
		expect(result.proposals[0]).toMatchObject({ tier: MATCH_TIER.SUBSET, difference: 0 });
		expect(A.sort(result.proposals[0]?.itemIds ?? [], (a, b): number => a.localeCompare(b))).toEqual([
			"q-1",
			"q-11",
			"q-5",
		]);
	});

	it("reports two equally good combinations as ambiguous", (): void => {
		const twins = [
			captureItem({ id: "t-1", provider: PROVIDER.QRIS, gross: 100_000, at: "2026-10-05T09:00:00+07:00" }),
			captureItem({ id: "t-2", provider: PROVIDER.QRIS, gross: 100_000, at: "2026-10-05T10:00:00+07:00" }),
			captureItem({ id: "t-3", provider: PROVIDER.QRIS, gross: 50_000, at: "2026-10-05T11:00:00+07:00" }),
		];
		const result = run([statementLine("L1", "2026-10-06", 148_950, "QRISDEMO SETTLEMENT MANUAL")], twins);
		expect(result.proposals[0]?.confidence).toBe(500);
		expect(result.proposals[0]?.alternatives.length).toBe(1);
	});
});

describe("rejections", (): void => {
	it("never proposes a pairing a person has rejected", (): void => {
		const lines = [statementLine("L1", "2026-10-02", 1_234_500, "QRISDEMO STL QRS-20261001-01")];
		const items = [batchItem("QRS-20261001-01", PROVIDER.QRIS, 1_234_500, "2026-10-02")];
		const result = run(lines, items, [matchSignature(["L1"], ["batch:QRS-20261001-01"])]);
		expect(result.proposals).toEqual([]);
		expect(result.unmatchedLineIds).toEqual(["L1"]);
	});
});
