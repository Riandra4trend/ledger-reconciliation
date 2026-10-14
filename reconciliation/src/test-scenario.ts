import { contractFee, PROVIDER, type TProvider } from "@lr/contracts";
import { manualClock, type TManualClock } from "@lr/shared";
import type { TDatabase } from "@lr/shared/db";
import { A } from "@mobily/ts-belt";
import type { TReconDeps } from "./deps";
import { importSettlement } from "./imports/import-settlement";
import { importStatement } from "./imports/import-statement";
import type { TParsedSettlement, TParsedSettlementLine } from "./parse/types";
import { writeSettlementCsv } from "./parse/writers";
import {
	bankCsv,
	openReconTestDatabase,
	postCapture,
	reconDeps,
	type TTestCapture,
	type TTestLine,
} from "./test-support";

export const SCENARIO_NOW = new Date("2026-10-08T02:00:00Z");
export const BANK_ACCOUNT = "777000123456";

export const CAPTURES: ReadonlyArray<TTestCapture> = [
	{
		provider: PROVIDER.QRIS,
		txn: "QTX-1",
		orderRef: "INV-20261005-0001",
		gross: 152_000,
		at: "2026-10-05T10:00:00+07:00",
	},
	{
		provider: PROVIDER.QRIS,
		txn: "QTX-2",
		orderRef: "INV-20261005-0002",
		gross: 87_500,
		at: "2026-10-05T13:00:00+07:00",
	},
	{
		provider: PROVIDER.QRIS,
		txn: "QTX-3",
		orderRef: "INV-20261005-0003",
		gross: 230_000,
		at: "2026-10-05T19:00:00+07:00",
	},
	{
		provider: PROVIDER.VA,
		txn: "VTX-1",
		orderRef: "INV-20261006-0001",
		gross: 250_000,
		at: "2026-10-06T09:00:00+07:00",
		vaNumber: "7770100000000001",
	},
	{
		provider: PROVIDER.VA,
		txn: "VTX-2",
		orderRef: "INV-20261006-0002",
		gross: 300_000,
		at: "2026-10-06T11:00:00+07:00",
		vaNumber: "7770100000000002",
	},
	{
		provider: PROVIDER.VA,
		txn: "VTX-3",
		orderRef: "INV-20261006-0003",
		gross: 200_000,
		at: "2026-10-06T15:00:00+07:00",
		vaNumber: "7770100000000003",
	},
	{
		provider: PROVIDER.EWALLET,
		txn: "ETX-1",
		orderRef: "INV-20261006-0004",
		gross: 87_500,
		at: "2026-10-06T10:00:00+07:00",
	},
	{
		provider: PROVIDER.EWALLET,
		txn: "ETX-2",
		orderRef: "INV-20261006-0005",
		gross: 120_000,
		at: "2026-10-06T14:00:00+07:00",
	},
	{
		provider: PROVIDER.EWALLET,
		txn: "ETX-3",
		orderRef: "INV-20261006-0006",
		gross: 45_000,
		at: "2026-10-06T20:00:00+07:00",
	},
	{
		provider: PROVIDER.EWALLET,
		txn: "ETX-OLD",
		orderRef: "INV-20261002-0009",
		gross: 60_000,
		at: "2026-10-02T12:00:00+07:00",
	},
	{
		provider: PROVIDER.QRIS,
		txn: "QTX-DUP",
		orderRef: "INV-20261006-0007",
		gross: 99_000,
		at: "2026-10-06T16:00:00+07:00",
		excess: 99_000,
	},
];

const qrisCaptures = A.filter(
	CAPTURES,
	(capture): boolean => capture.provider === PROVIDER.QRIS && capture.excess === undefined,
);

export const qrisSettlement = (feeSurcharge: number): TParsedSettlement => ({
	provider: PROVIDER.QRIS,
	batches: [
		{
			batchId: "QRS-20261005-01",
			payoutDate: "2026-10-06",
			lines: A.mapWithIndex(qrisCaptures, (index: number, capture: TTestCapture): TParsedSettlementLine => {
				const fee =
					contractFee(capture.provider as TProvider, capture.gross) + (index === 0 ? feeSurcharge : 0);
				return {
					lineNo: index + 1,
					providerTxnId: capture.txn,
					orderRef: capture.orderRef,
					transactedAt: new Date(capture.at),
					gross: capture.gross,
					fee,
					net: capture.gross - fee,
				};
			}),
		},
	],
});

export const BATCH_NET = 466_213;

export const STATEMENT_LINES = (qrisCredit: number): ReadonlyArray<TTestLine> => [
	{ date: "2026-10-06", description: "QRISDEMO STL QRS-20261005-01", amount: qrisCredit },
	{ date: "2026-10-06", description: "TRF VA 7770100000000001 BUDI S", amount: 246_000 },
	{ date: "2026-10-06", description: "TRF VA PEMBAYARAN", amount: 296_000 },
	{ date: "2026-10-06", description: "TRF VA PEMBAYARAN TAGIHAN", amount: 196_000 },
	{ date: "2026-10-07", description: "DOMPETDEMO STL 20261007", amount: 248_712 },
	{ date: "2026-10-07", description: "TRF DARI CV CONTOH JAYA", amount: 1_250_000 },
	{ date: "2026-10-07", description: "BIAYA ADM", amount: -15_000 },
	{ date: "2026-10-07", description: "TRF VA 7770100000000001 BUDI S", amount: 246_000 },
];

export type TScenario = {
	readonly database: TDatabase;
	readonly clock: TManualClock;
	readonly deps: TReconDeps;
};

export const buildScenario = async (qrisCredit: number = BATCH_NET): Promise<TScenario> => {
	const database = await openReconTestDatabase();
	const clock = manualClock(new Date("2026-10-06T00:00:00Z"));
	const deps = reconDeps(database, clock);
	await A.reduce(CAPTURES, Promise.resolve(), async (previous, capture): Promise<void> => {
		await previous;
		await postCapture(database, clock, capture);
	});
	await importSettlement(deps, {
		provider: PROVIDER.QRIS,
		fileName: "qris-settlement-20261006.csv",
		content: writeSettlementCsv(PROVIDER.QRIS, qrisSettlement(0)),
	});
	clock.set(SCENARIO_NOW);
	await importStatement(deps, {
		fileName: "bank-demo-20261006-20261007.csv",
		content: bankCsv(BANK_ACCOUNT, "2026-10-06", "2026-10-07", 50_000_000, STATEMENT_LINES(qrisCredit)),
	});
	return { database, clock, deps };
};
