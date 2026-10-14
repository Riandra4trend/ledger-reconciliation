import { AGEING_BUCKET, AGEING_GROUP, EXCEPTION_KIND, PROVIDER, type TFeeRow } from "@lr/contracts";
import { runMatching } from "@lr/reconciliation";
import { buildScenario, type TScenario } from "@lr/reconciliation/testing";
import { A } from "@mobily/ts-belt";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ageing, bucketOf } from "./ageing";
import { cashPosition } from "./cash-position";
import { feeAnalysis } from "./fees";

let scenario: TScenario;

beforeAll(async (): Promise<void> => {
	scenario = await buildScenario();
	await runMatching(scenario.deps);
});

afterAll(async (): Promise<void> => {
	await scenario.database.close();
});

describe("daily cash position", (): void => {
	it("splits cash into bank, in transit and still owed by each provider, day by day", async (): Promise<void> => {
		const report = await cashPosition(scenario.database.db, "2026-10-05", "2026-10-07");
		const [monday, tuesday] = report.days;
		expect(monday).toMatchObject({
			bankLedger: 0,
			bankStatement: null,
			inTransit: 0,
			owedByProviders: 529_500,
		});
		expect(tuesday).toMatchObject({
			bankLedger: 712_213,
			bankStatement: 51_204_213,
			inTransit: 0,
			clearing: { [PROVIDER.QRIS]: 99_000, [PROVIDER.VA]: 500_000, [PROVIDER.EWALLET]: 312_500 },
		});
		expect(tuesday?.total).toBe(712_213 + 911_500);
	});

	it("reproduces what was known at an earlier moment, before the bank lines were matched", async (): Promise<void> => {
		const before = await cashPosition(
			scenario.database.db,
			"2026-10-06",
			"2026-10-06",
			new Date("2026-10-07T00:00:00Z"),
		);
		expect(before.days[0]).toMatchObject({ bankLedger: 0, inTransit: 466_213 });
	});
});

describe("fee analysis", (): void => {
	it("compares fees booked with the contracted rate on the volume each provider settled", async (): Promise<void> => {
		const report = await feeAnalysis(scenario.database.db, "2026-10-05", "2026-10-07");
		const rowOf = (provider: string): TFeeRow | null =>
			A.find(report.rows, (row: TFeeRow): boolean => row.provider === provider) ?? null;
		expect(rowOf(PROVIDER.QRIS)).toMatchObject({
			captures: 4,
			capturedGross: 568_500,
			settledGross: 469_500,
			feesCharged: 3_287,
			contractedFees: 3_287,
			variance: 0,
			effectiveBasisPoints: 70,
		});
		expect(rowOf(PROVIDER.VA)).toMatchObject({
			settledGross: 250_000,
			feesCharged: 4_000,
			effectiveBasisPoints: 160,
		});
		expect(rowOf(PROVIDER.EWALLET)).toMatchObject({ settledGross: 252_500, feesCharged: 3_788, variance: 0 });
	});
});

describe("ageing", (): void => {
	it("buckets by days since the money was due", (): void => {
		expect(A.map([0, 1, 2, 3, 4, 7, 8, 30], bucketOf)).toEqual([
			AGEING_BUCKET.DAYS_0_1,
			AGEING_BUCKET.DAYS_0_1,
			AGEING_BUCKET.DAYS_2_3,
			AGEING_BUCKET.DAYS_2_3,
			AGEING_BUCKET.DAYS_4_7,
			AGEING_BUCKET.DAYS_4_7,
			AGEING_BUCKET.DAYS_8_PLUS,
			AGEING_BUCKET.DAYS_8_PLUS,
		]);
	});

	it("ages open ledger items, unconfirmed bank lines and open exceptions", async (): Promise<void> => {
		const report = await ageing(scenario.database.db, "2026-10-08");
		const wallet = A.find(
			report.rows,
			(row): boolean => row.group === AGEING_GROUP.LEDGER_ITEMS && row.provider === PROVIDER.EWALLET,
		);
		expect(wallet).toMatchObject({ count: 1, amount: 59_100 });
		expect(A.find(wallet?.cells ?? [], (cell): boolean => cell.count > 0)?.bucket).toBe(
			AGEING_BUCKET.DAYS_4_7,
		);
		expect(A.find(report.rows, (row): boolean => row.group === AGEING_GROUP.BANK_LINES)?.count).toBe(5);
		const duplicates = A.find(report.rows, (row): boolean => row.kind === EXCEPTION_KIND.DUPLICATE);
		expect(duplicates?.count).toBe(2);
	});
});
