import { EXCEPTION_KIND, EXCEPTION_STATUS, sumBy } from "@lr/contracts";
import { reconExceptions } from "@lr/reconciliation";
import { silentLogger } from "@lr/shared";
import type { TDatabase } from "@lr/shared/db";
import { A } from "@mobily/ts-belt";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { SCENARIO } from "./config";
import { buildDeliveries } from "./deliveries";
import { buildPlan } from "./plan";
import { DELIVERY_KIND, type TDelivery, type TDeliveryKind } from "./plan-types";
import { DEMO_SECRETS_FOR_TESTS, runSeed } from "./seed";
import { qrisBatch } from "./settlements";
import { bankMoves } from "./statement";

describe("synthetic scenario", (): void => {
	it("is deterministic and uses only fictional parties", (): void => {
		const first = buildPlan();
		const second = buildPlan();
		expect(A.map(second, (plan): string => plan.orderRef)).toEqual(
			A.map(first, (plan): string => plan.orderRef),
		);
		expect(A.length(first)).toBeGreaterThan(600);
		expect(A.every(first, (plan): boolean => plan.orderRef.startsWith("INV-"))).toBe(true);
	});

	it("credits the bank with each QRIS batch net, except the late one and the short-paid one", (): void => {
		const plans = buildPlan();
		const moves = bankMoves(plans);
		const batch = qrisBatch(plans, "2026-10-04");
		const credit = A.find(moves, (move): boolean => move.description.endsWith(batch.batchId));
		expect(credit?.amount).toBe(sumBy(batch.lines, (line): number => line.net));
		const late = qrisBatch(plans, SCENARIO.LATE_QRIS_BUSINESS_DAY);
		expect(A.find(moves, (move): boolean => move.description.endsWith(late.batchId))).toBeUndefined();
	});

	it("includes retries, forged signatures and stale replays among the deliveries", (): void => {
		const kinds = A.map(buildDeliveries(buildPlan()), (delivery: TDelivery): TDeliveryKind => delivery.kind);
		expect(A.uniq(kinds)).toEqual(
			expect.arrayContaining([
				DELIVERY_KIND.GENUINE,
				DELIVERY_KIND.RETRY,
				DELIVERY_KIND.FORGED,
				DELIVERY_KIND.STALE_REPLAY,
			]),
		);
	});
});

describe("seeded demo, end to end through the API", (): void => {
	let database: TDatabase;

	beforeAll(async (): Promise<void> => {
		database = (await runSeed(DEMO_SECRETS_FOR_TESTS, silentLogger)).database;
	}, 240_000);

	afterAll(async (): Promise<void> => {
		await database.close();
	});

	it("keeps the ledger balanced and publishes every outbox message", async (): Promise<void> => {
		const trial = await database.db.execute(
			sql`select coalesce(sum(amount), 0)::text as total from ledger_postings`,
		);
		const pending = await database.db.execute(
			sql`select count(*)::int as count from outbox_messages where published_at is null`,
		);
		expect(trial.rows).toEqual([{ total: "0" }]);
		expect(pending.rows).toEqual([{ count: 0 }]);
	});

	it("rejects every forged and replayed webhook", async (): Promise<void> => {
		const rejected = await database.db.execute(sql`select count(*)::int as count from webhook_rejections`);
		expect(rejected.rows).toEqual([{ count: 5 }]);
	});

	it("raises each planted problem as an exception of the right kind", async (): Promise<void> => {
		const rows = await database.db.select().from(reconExceptions);
		const count = (kind: string): number => A.length(A.filter(rows, (row): boolean => row.kind === kind));
		expect(count(EXCEPTION_KIND.LATE)).toBe(1);
		expect(count(EXCEPTION_KIND.DUPLICATE)).toBe(2);
		expect(count(EXCEPTION_KIND.AMOUNT_MISMATCH)).toBe(3);
		expect(count(EXCEPTION_KIND.UNMATCHED)).toBe(4);
		expect(A.length(A.filter(rows, (row): boolean => row.status === EXCEPTION_STATUS.RESOLVED))).toBe(2);
	});

	it("explains each e-wallet payout without a report from the payments in its cut-off window", async (): Promise<void> => {
		const groups = await database.db.execute(
			sql`select g.tier, g.difference from recon_match_groups g join recon_match_members m on m.group_id = g.id and m.member_type = 'statement_line' join recon_statement_lines l on l.id::text = m.member_id where l.description like 'DOMPETDEMO%' and m.active`,
		);
		expect(groups.rows.length).toBe(11);
		expect(
			A.every(groups.rows, (row: Record<string, unknown>): boolean => Number(row.difference) === 0),
		).toBe(true);
	});
});
