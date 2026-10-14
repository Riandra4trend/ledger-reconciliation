import type { TMigration } from "@lr/shared/db";

const PAYMENT_TABLES = `
create table payment_intents (
	id bigint generated always as identity primary key,
	order_ref text not null unique,
	provider text not null,
	amount bigint not null check (amount > 0),
	allow_partial boolean not null default false,
	status text not null,
	amount_paid bigint not null default 0 check (amount_paid >= 0),
	amount_refunded bigint not null default 0 check (amount_refunded >= 0),
	va_number text unique,
	customer_label text,
	expires_at timestamptz not null,
	created_at timestamptz not null,
	updated_at timestamptz not null,
	version integer not null default 1
);
create index payment_intents_status_idx on payment_intents (status, created_at);

create table payment_transactions (
	provider text not null,
	provider_txn_id text not null,
	kind text not null check (kind in ('capture', 'refund')),
	intent_id bigint not null references payment_intents (id),
	amount bigint not null check (amount > 0),
	occurred_at timestamptz not null,
	primary key (provider, provider_txn_id, kind)
);

create table webhook_inbox (
	id bigint generated always as identity primary key,
	provider text not null,
	event_id text not null,
	event_type text not null,
	intent_id bigint references payment_intents (id),
	event jsonb not null,
	body_sha256 text not null,
	signed_at timestamptz not null,
	received_at timestamptz not null,
	status text not null,
	outcome text not null,
	attempts integer not null default 1,
	processed_at timestamptz,
	constraint webhook_inbox_event_unique unique (provider, event_id)
);
create index webhook_inbox_deferred_idx on webhook_inbox (intent_id, signed_at) where status = 'deferred';

create table webhook_rejections (
	id bigint generated always as identity primary key,
	provider text not null,
	reason text not null,
	body_sha256 text not null,
	received_at timestamptz not null
);

create table payment_events (
	id bigint generated always as identity primary key,
	intent_id bigint not null references payment_intents (id),
	inbox_id bigint references webhook_inbox (id),
	event_type text not null,
	from_status text not null,
	to_status text not null,
	outcome text not null,
	amount bigint,
	occurred_at timestamptz not null,
	recorded_at timestamptz not null
);
create index payment_events_intent_idx on payment_events (intent_id, id);

create table outbox_messages (
	id bigint generated always as identity primary key,
	topic text not null,
	aggregate_id text not null,
	payload jsonb not null,
	created_at timestamptz not null,
	published_at timestamptz,
	attempts integer not null default 0,
	last_error text
);
create index outbox_pending_idx on outbox_messages (id) where published_at is null;
`;

export const PAYMENT_MIGRATIONS: ReadonlyArray<TMigration> = [
	{ id: "payments_0001_tables", sql: PAYMENT_TABLES },
];
