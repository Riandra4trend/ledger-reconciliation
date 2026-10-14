export const BANK_CSV = {
	DELIMITER: ",",
	ACCOUNT: "Rekening",
	HOLDER: "Nama",
	PERIOD: "Periode",
	CURRENCY: "Mata Uang",
	TABLE_START: "Tanggal",
	COLUMNS: ["Tanggal", "Keterangan", "Cabang", "Jumlah", "Saldo"],
	OPENING: "SALDO AWAL",
	CLOSING: "SALDO AKHIR",
	PERIOD_SEPARATOR: " - ",
	CREDIT: "CR",
	DEBIT: "DB",
} as const;

export const MT940 = {
	STATEMENT_REF: "20",
	ACCOUNT: "25",
	SEQUENCE: "28C",
	OPENING: "60F",
	OPENING_INTERIM: "60M",
	LINE: "61",
	INFO: "86",
	CLOSING: "62F",
	CLOSING_INTERIM: "62M",
	AVAILABLE: "64",
	CREDIT: "C",
	DEBIT: "D",
	REVERSAL_CREDIT: "RC",
	REVERSAL_DEBIT: "RD",
} as const;

export const QRIS_SETTLEMENT_CSV = {
	DELIMITER: ",",
	COLUMNS: [
		"settlement_id",
		"payout_date",
		"transaction_id",
		"merchant_ref",
		"transaction_time",
		"gross_amount",
		"mdr_amount",
		"net_amount",
	],
} as const;

export const EWALLET_SETTLEMENT_CSV = {
	DELIMITER: ";",
	COLUMNS: ["batch_ref", "trx_id", "order_id", "trx_time", "amount", "fee", "settled_amount", "settle_date"],
} as const;

export const PARSE_FAILURE = {
	EMPTY: "empty_file",
	UNKNOWN_FORMAT: "unknown_format",
	MISSING_HEADER: "missing_header",
	MISSING_FIELD: "missing_field",
	BAD_DATE: "bad_date",
	BAD_AMOUNT: "bad_amount",
	FRACTIONAL_RUPIAH: "fractional_rupiah",
	MISSING_BALANCE: "missing_balance",
	MIXED_PAYOUT_DATES: "mixed_payout_dates",
	UNSUPPORTED_PROVIDER: "unsupported_provider",
} as const;
export type TParseFailure = (typeof PARSE_FAILURE)[keyof typeof PARSE_FAILURE];
