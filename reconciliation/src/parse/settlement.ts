import { PROVIDER, type TProvider } from "@lr/contracts";
import { A, D } from "@mobily/ts-belt";
import { match } from "ts-pattern";
import { parseCsv } from "./csv";
import { parseDmy, parseDmyTimeWib, parseInstant } from "./dates";
import { EWALLET_SETTLEMENT_CSV, PARSE_FAILURE, QRIS_SETTLEMENT_CSV } from "./formats";
import {
	parseFailure,
	requireAmount,
	requireValue,
	type TParsedSettlement,
	type TParsedSettlementBatch,
	type TParsedSettlementLine,
} from "./types";

type TRow = ReadonlyArray<string>;

type TLayout = {
	readonly delimiter: string;
	readonly columns: ReadonlyArray<string>;
	readonly parseDate: (text: string) => string | null;
	readonly parseInstant: (text: string) => Date | null;
};

type TRawLine = TParsedSettlementLine & {
	readonly batchId: string;
	readonly payoutDate: string;
};

const QRIS_LAYOUT: TLayout = {
	delimiter: QRIS_SETTLEMENT_CSV.DELIMITER,
	columns: QRIS_SETTLEMENT_CSV.COLUMNS,
	parseDate: (text: string): string | null => (/^\d{4}-\d{2}-\d{2}$/.test(text) ? text : null),
	parseInstant,
};

const EWALLET_LAYOUT: TLayout = {
	delimiter: EWALLET_SETTLEMENT_CSV.DELIMITER,
	columns: EWALLET_SETTLEMENT_CSV.COLUMNS,
	parseDate: parseDmy,
	parseInstant: parseDmyTimeWib,
};

const QRIS_ORDER = { BATCH: 0, PAYOUT: 1, TXN: 2, ORDER: 3, TIME: 4, GROSS: 5, FEE: 6, NET: 7 } as const;
const EWALLET_ORDER = { BATCH: 0, TXN: 1, ORDER: 2, TIME: 3, GROSS: 4, FEE: 5, NET: 6, PAYOUT: 7 } as const;

type TOrder = typeof QRIS_ORDER | typeof EWALLET_ORDER;

type TLayoutChoice = {
	readonly layout: TLayout;
	readonly order: TOrder;
};

const layoutFor = (provider: TProvider): TLayoutChoice =>
	match(provider)
		.with(PROVIDER.QRIS, (): TLayoutChoice => ({ layout: QRIS_LAYOUT, order: QRIS_ORDER }))
		.with(PROVIDER.EWALLET, (): TLayoutChoice => ({ layout: EWALLET_LAYOUT, order: EWALLET_ORDER }))
		.with(PROVIDER.VA, (): never => {
			throw parseFailure(PARSE_FAILURE.UNSUPPORTED_PROVIDER, 0);
		})
		.exhaustive();

const cell = (row: TRow, index: number): string => (row[index] ?? "").trim();

const readLine = (layout: TLayout, order: TOrder, row: TRow, rowNumber: number, lineNo: number): TRawLine => {
	const column = (index: number): string => cell(row, index);
	const name = (index: number): string => layout.columns[index] ?? "";
	return {
		batchId: requireValue(
			column(order.BATCH) || null,
			PARSE_FAILURE.MISSING_FIELD,
			rowNumber,
			name(order.BATCH),
		),
		payoutDate: requireValue(
			layout.parseDate(column(order.PAYOUT)),
			PARSE_FAILURE.BAD_DATE,
			rowNumber,
			name(order.PAYOUT),
		),
		lineNo,
		providerTxnId: requireValue(
			column(order.TXN) || null,
			PARSE_FAILURE.MISSING_FIELD,
			rowNumber,
			name(order.TXN),
		),
		orderRef: column(order.ORDER),
		transactedAt: requireValue(
			layout.parseInstant(column(order.TIME)),
			PARSE_FAILURE.BAD_DATE,
			rowNumber,
			name(order.TIME),
		),
		gross: requireAmount(column(order.GROSS), rowNumber, name(order.GROSS)),
		fee: requireAmount(column(order.FEE), rowNumber, name(order.FEE)),
		net: requireAmount(column(order.NET), rowNumber, name(order.NET)),
	};
};

const toBatch = (batchId: string, lines: ReadonlyArray<TRawLine>): TParsedSettlementBatch => {
	const payoutDates = A.uniq(A.map(lines, (line: TRawLine): string => line.payoutDate));
	if (A.length(payoutDates) !== 1) {
		throw parseFailure(PARSE_FAILURE.MIXED_PAYOUT_DATES, 0, batchId);
	}
	return {
		batchId,
		payoutDate: payoutDates[0] ?? "",
		lines: A.mapWithIndex(
			lines,
			(index: number, line: TRawLine): TParsedSettlementLine => ({
				lineNo: index + 1,
				providerTxnId: line.providerTxnId,
				orderRef: line.orderRef,
				transactedAt: line.transactedAt,
				gross: line.gross,
				fee: line.fee,
				net: line.net,
			}),
		),
	};
};

export const parseSettlementCsv = (provider: TProvider, content: string): TParsedSettlement => {
	const { layout, order } = layoutFor(provider);
	const rows = parseCsv(content, layout.delimiter);
	const header = A.head(rows) ?? [];
	if (A.isEmpty(rows) || cell(header, 0) !== layout.columns[0]) {
		throw parseFailure(A.isEmpty(rows) ? PARSE_FAILURE.EMPTY : PARSE_FAILURE.MISSING_HEADER, 1);
	}
	const lines = A.mapWithIndex(
		A.drop(rows, 1),
		(index: number, row: TRow): TRawLine => readLine(layout, order, row, index + 2, index + 1),
	);
	const grouped = A.groupBy(lines, (line: TRawLine): string => line.batchId);
	return {
		provider,
		batches: A.map(
			D.keys(grouped),
			(batchId: string): TParsedSettlementBatch => toBatch(batchId, grouped[batchId] ?? []),
		),
	};
};
