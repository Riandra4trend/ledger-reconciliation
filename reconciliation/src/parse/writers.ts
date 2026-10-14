import { PROVIDER, type TProvider } from "@lr/contracts";
import { A } from "@mobily/ts-belt";
import { match } from "ts-pattern";
import { formatIdrBalance, formatIdrPlain } from "./amount";
import { formatDmy, formatDmyTimeWib, formatYymmdd } from "./dates";
import { BANK_CSV, EWALLET_SETTLEMENT_CSV, MT940, PARSE_FAILURE, QRIS_SETTLEMENT_CSV } from "./formats";
import {
	parseFailure,
	type TParsedSettlement,
	type TParsedSettlementBatch,
	type TParsedSettlementLine,
	type TParsedStatement,
	type TParsedStatementLine,
} from "./types";

const NEWLINE = "\n";
const COMMA = ",";
const DECIMAL_COMMA = ",";
const WIB_OFFSET_MS = 7 * 3_600_000;
const ISO_SECONDS = 19;
const WIB_ZONE = "+07:00";
const TRANSACTION_TYPE = "NTRF";
const NO_REFERENCE = "NONREF";
const CURRENCY = "IDR";

const quote = (value: string): string => `"${value.replaceAll('"', '""')}"`;
const signedAmount = (amount: number): string =>
	`${formatIdrPlain(amount)} ${amount < 0 ? BANK_CSV.DEBIT : BANK_CSV.CREDIT}`;
const mtAmount = (amount: number): string => `${Math.abs(amount)}${DECIMAL_COMMA}00`;
const mark = (amount: number): string => (amount < 0 ? MT940.DEBIT : MT940.CREDIT);
const wibIso = (instant: Date): string =>
	`${new Date(instant.getTime() + WIB_OFFSET_MS).toISOString().slice(0, ISO_SECONDS)}${WIB_ZONE}`;

export type TStatementHeader = {
	readonly holder: string;
};

export const writeBankCsv = (statement: TParsedStatement, header: TStatementHeader): string =>
	A.join(
		[
			`${BANK_CSV.ACCOUNT}${COMMA}${statement.bankAccountNo}`,
			`${BANK_CSV.HOLDER}${COMMA}${quote(header.holder)}`,
			`${BANK_CSV.PERIOD}${COMMA}${formatDmy(statement.periodStart)}${BANK_CSV.PERIOD_SEPARATOR}${formatDmy(statement.periodEnd)}`,
			`${BANK_CSV.CURRENCY}${COMMA}${CURRENCY}`,
			"",
			A.join(BANK_CSV.COLUMNS, COMMA),
			A.join(
				[
					formatDmy(statement.periodStart),
					BANK_CSV.OPENING,
					"",
					"",
					quote(formatIdrBalance(statement.openingBalance)),
				],
				COMMA,
			),
			...A.map(statement.lines, (line: TParsedStatementLine): string =>
				A.join(
					[
						formatDmy(line.bookedOn),
						quote(line.description),
						line.bankReference ?? "",
						quote(signedAmount(line.amount)),
						line.balanceAfter === null ? "" : quote(formatIdrBalance(line.balanceAfter)),
					],
					COMMA,
				),
			),
			A.join(
				[
					formatDmy(statement.periodEnd),
					BANK_CSV.CLOSING,
					"",
					"",
					quote(formatIdrBalance(statement.closingBalance)),
				],
				COMMA,
			),
		],
		NEWLINE,
	);

export const writeMt940 = (statement: TParsedStatement, reference: string): string =>
	A.join(
		[
			`:${MT940.STATEMENT_REF}:${reference}`,
			`:${MT940.ACCOUNT}:${statement.bankAccountNo}`,
			`:${MT940.SEQUENCE}:00001/001`,
			`:${MT940.OPENING}:${mark(statement.openingBalance)}${formatYymmdd(statement.periodStart)}${CURRENCY}${mtAmount(statement.openingBalance)}`,
			...A.flat(
				A.map(
					statement.lines,
					(line: TParsedStatementLine): ReadonlyArray<string> => [
						`:${MT940.LINE}:${formatYymmdd(line.bookedOn)}${formatYymmdd(line.bookedOn).slice(2)}${mark(line.amount)}${mtAmount(line.amount)}${TRANSACTION_TYPE}${NO_REFERENCE}${line.bankReference === null ? "" : `//${line.bankReference}`}`,
						`:${MT940.INFO}:${line.description}`,
					],
				),
			),
			`:${MT940.CLOSING}:${mark(statement.closingBalance)}${formatYymmdd(statement.periodEnd)}${CURRENCY}${mtAmount(statement.closingBalance)}`,
			"-",
		],
		NEWLINE,
	);

const qrisRow = (batch: TParsedSettlementBatch, line: TParsedSettlementLine): ReadonlyArray<string> => [
	batch.batchId,
	batch.payoutDate,
	line.providerTxnId,
	line.orderRef,
	wibIso(line.transactedAt),
	String(line.gross),
	String(line.fee),
	String(line.net),
];

const ewalletRow = (batch: TParsedSettlementBatch, line: TParsedSettlementLine): ReadonlyArray<string> => [
	batch.batchId,
	line.providerTxnId,
	line.orderRef,
	formatDmyTimeWib(line.transactedAt),
	String(line.gross),
	String(line.fee),
	String(line.net),
	formatDmy(batch.payoutDate),
];

type TSettlementWriter = {
	readonly columns: ReadonlyArray<string>;
	readonly delimiter: string;
	readonly row: (batch: TParsedSettlementBatch, line: TParsedSettlementLine) => ReadonlyArray<string>;
};

const writerFor = (provider: TProvider): TSettlementWriter =>
	match(provider)
		.with(
			PROVIDER.QRIS,
			(): TSettlementWriter => ({
				columns: QRIS_SETTLEMENT_CSV.COLUMNS,
				delimiter: QRIS_SETTLEMENT_CSV.DELIMITER,
				row: qrisRow,
			}),
		)
		.with(
			PROVIDER.EWALLET,
			(): TSettlementWriter => ({
				columns: EWALLET_SETTLEMENT_CSV.COLUMNS,
				delimiter: EWALLET_SETTLEMENT_CSV.DELIMITER,
				row: ewalletRow,
			}),
		)
		.with(PROVIDER.VA, (): never => {
			throw parseFailure(PARSE_FAILURE.UNSUPPORTED_PROVIDER, 0);
		})
		.exhaustive();

export const writeSettlementCsv = (provider: TProvider, settlement: TParsedSettlement): string => {
	const layout = writerFor(provider);
	return A.join(
		[
			A.join(layout.columns, layout.delimiter),
			...A.flat(
				A.map(
					settlement.batches,
					(batch: TParsedSettlementBatch): ReadonlyArray<string> =>
						A.map(batch.lines, (line: TParsedSettlementLine): string =>
							A.join(layout.row(batch, line), layout.delimiter),
						),
				),
			),
		],
		NEWLINE,
	);
};
