import type { TMigration } from "@lr/shared/db";

const RECONCILIATION_TABLES = `
create table recon_statement_imports (
	id bigint generated always as identity primary key,
	account_code text not null references ledger_accounts (code),
	bank_account_no text not null,
	format text not null check (format in ('csv', 'mt940')),
	file_name text not null,
	file_sha256 text not null,
	period_start date not null,
	period_end date not null,
	opening_balance bigint not null,
	closing_balance bigint not null,
	line_count integer not null,
	imported_at timestamptz not null,
	constraint recon_statement_imports_file_unique unique (file_sha256),
	check (period_end >= period_start)
);

create table recon_statement_lines (
	id bigint generated always as identity primary key,
	import_id bigint not null references recon_statement_imports (id),
	line_no integer not null,
	booked_on date not null,
	amount bigint not null check (amount <> 0),
	description text not null,
	bank_reference text,
	balance_after bigint,
	constraint recon_statement_lines_unique unique (import_id, line_no)
);
create index recon_statement_lines_booked_idx on recon_statement_lines (booked_on, id);

create table recon_settlement_imports (
	id bigint generated always as identity primary key,
	provider text not null,
	file_name text not null,
	file_sha256 text not null,
	batch_count integer not null,
	line_count integer not null,
	imported_at timestamptz not null,
	constraint recon_settlement_imports_file_unique unique (file_sha256)
);

create table recon_settlement_batches (
	id text primary key,
	import_id bigint not null references recon_settlement_imports (id),
	provider text not null,
	payout_date date not null,
	gross_total bigint not null,
	fee_total bigint not null,
	net_total bigint not null,
	line_count integer not null,
	journal_id bigint not null references ledger_journals (id),
	check (gross_total - fee_total = net_total)
);

create table recon_settlement_lines (
	id bigint generated always as identity primary key,
	batch_id text not null references recon_settlement_batches (id),
	line_no integer not null,
	provider_txn_id text not null,
	order_ref text not null,
	transacted_at timestamptz not null,
	gross bigint not null,
	fee bigint not null,
	net bigint not null,
	constraint recon_settlement_lines_unique unique (batch_id, line_no),
	check (gross - fee = net)
);
create index recon_settlement_lines_txn_idx on recon_settlement_lines (provider_txn_id);

create table recon_match_groups (
	id bigint generated always as identity primary key,
	scope text not null check (scope in ('bank', 'settlement')),
	tier text not null,
	confidence integer not null check (confidence between 0 and 1000),
	status text not null check (status in ('suggested', 'confirmed', 'rejected')),
	signature text not null,
	reasons jsonb not null,
	alternatives jsonb not null default '[]'::jsonb,
	statement_amount bigint not null,
	items_amount bigint not null,
	difference bigint not null,
	journal_id bigint references ledger_journals (id),
	created_at timestamptz not null,
	decided_at timestamptz,
	decided_by text
);
create index recon_match_groups_status_idx on recon_match_groups (scope, status);

create table recon_match_members (
	id bigint generated always as identity primary key,
	group_id bigint not null references recon_match_groups (id),
	scope text not null,
	member_type text not null,
	member_id text not null,
	amount bigint not null,
	active boolean not null default true
);
create unique index recon_match_members_active_unique on recon_match_members (scope, member_type, member_id) where active;
create index recon_match_members_group_idx on recon_match_members (group_id);

create table recon_exceptions (
	id bigint generated always as identity primary key,
	kind text not null check (kind in ('unmatched', 'amount_mismatch', 'duplicate', 'late')),
	status text not null check (status in ('open', 'assigned', 'resolved')),
	subject_type text not null,
	subject_id text not null,
	provider text,
	amount bigint not null,
	difference bigint not null default 0,
	reference text,
	detail jsonb not null default '{}'::jsonb,
	detected_at timestamptz not null,
	age_basis_on date not null,
	assignee text,
	assigned_at timestamptz,
	resolution_action text,
	resolution_note text,
	resolution_journal_id bigint references ledger_journals (id),
	resolved_at timestamptz,
	resolved_by text,
	check (status <> 'resolved' or resolved_at is not null)
);
create unique index recon_exceptions_open_unique on recon_exceptions (kind, subject_type, subject_id) where status <> 'resolved';
create index recon_exceptions_status_idx on recon_exceptions (status, kind);
`;

export const RECONCILIATION_MIGRATIONS: ReadonlyArray<TMigration> = [
	{ id: "reconciliation_0001_tables", sql: RECONCILIATION_TABLES },
];
