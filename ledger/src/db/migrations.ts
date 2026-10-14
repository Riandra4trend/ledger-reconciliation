import type { TMigration } from "@lr/shared/db";

const LEDGER_TABLES = `
create table ledger_accounts (
	code text primary key check (code ~ '^[0-9]{4}$'),
	name text not null,
	type text not null check (type in ('asset', 'liability', 'equity', 'revenue', 'expense')),
	created_at timestamptz not null default now()
);

create table ledger_journals (
	id bigint generated always as identity primary key,
	kind text not null,
	description text not null,
	idempotency_key text not null,
	request_hash text not null,
	effective_at timestamptz not null,
	recorded_at timestamptz not null,
	reverses_journal_id bigint references ledger_journals (id),
	source_type text,
	source_id text,
	metadata jsonb not null default '{}'::jsonb,
	constraint ledger_journals_idempotency_key_unique unique (idempotency_key),
	constraint ledger_journals_reversed_once unique (reverses_journal_id),
	constraint ledger_journals_not_self_reversal check (reverses_journal_id is null or reverses_journal_id <> id)
);
create index ledger_journals_effective_idx on ledger_journals (effective_at, id);
create index ledger_journals_source_idx on ledger_journals (source_type, source_id);
create index ledger_journals_kind_idx on ledger_journals (kind, effective_at);

create table ledger_postings (
	id bigint generated always as identity primary key,
	journal_id bigint not null references ledger_journals (id),
	line_no integer not null check (line_no > 0),
	account_code text not null references ledger_accounts (code),
	amount bigint not null check (amount <> 0 and amount between -9007199254740991 and 9007199254740991),
	memo text,
	constraint ledger_postings_line_unique unique (journal_id, line_no)
);
create index ledger_postings_account_idx on ledger_postings (account_code, journal_id);
`;

const LEDGER_INTEGRITY = `
create function ledger_check_journal(target bigint) returns void language plpgsql as $$
declare
	total numeric;
	line_count integer;
	original bigint;
	differences integer;
begin
	select coalesce(sum(amount), 0), count(*) into total, line_count from ledger_postings where journal_id = target;
	if line_count < 2 or total <> 0 then
		raise exception 'journal % is unbalanced: % postings summing to %', target, line_count, total
			using errcode = 'LR001';
	end if;
	select reverses_journal_id into original from ledger_journals where id = target;
	if original is null then
		return;
	end if;
	if exists (select 1 from ledger_journals where id = original and reverses_journal_id is not null) then
		raise exception 'journal % reverses a reversal', target using errcode = 'LR003';
	end if;
	select count(*) into differences from (
		(select account_code, -amount as amount from ledger_postings where journal_id = original
			except all
			select account_code, amount from ledger_postings where journal_id = target)
		union all
		(select account_code, amount from ledger_postings where journal_id = target
			except all
			select account_code, -amount from ledger_postings where journal_id = original)
	) as mismatched;
	if differences > 0 then
		raise exception 'journal % does not mirror journal %', target, original using errcode = 'LR004';
	end if;
end $$;

create function ledger_journal_inserted() returns trigger language plpgsql as $$
begin
	perform ledger_check_journal(NEW.id);
	return null;
end $$;

create function ledger_posting_inserted() returns trigger language plpgsql as $$
begin
	perform ledger_check_journal(NEW.journal_id);
	return null;
end $$;

create constraint trigger ledger_journals_balanced after insert on ledger_journals
	deferrable initially deferred for each row execute function ledger_journal_inserted();
create constraint trigger ledger_postings_balanced after insert on ledger_postings
	deferrable initially deferred for each row execute function ledger_posting_inserted();

create function ledger_block_mutation() returns trigger language plpgsql as $$
begin
	raise exception '% on % is not allowed: the ledger is append-only', TG_OP, TG_TABLE_NAME
		using errcode = 'LR002';
end $$;

create trigger ledger_journals_append_only before update or delete on ledger_journals
	for each row execute function ledger_block_mutation();
create trigger ledger_postings_append_only before update or delete on ledger_postings
	for each row execute function ledger_block_mutation();
create trigger ledger_journals_no_truncate before truncate on ledger_journals
	for each statement execute function ledger_block_mutation();
create trigger ledger_postings_no_truncate before truncate on ledger_postings
	for each statement execute function ledger_block_mutation();
`;

export const LEDGER_MIGRATIONS: ReadonlyArray<TMigration> = [
	{ id: "ledger_0001_tables", sql: LEDGER_TABLES },
	{ id: "ledger_0002_integrity", sql: LEDGER_INTEGRITY },
];
