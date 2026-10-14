# Architecture

One Node process serves the API and the built web app. Storage is PGlite, PostgreSQL compiled to WebAssembly and running in the same process, reached through Drizzle. Every package is TypeScript exported from source and composed by npm workspaces.

```
                          +-------------------------- api (Hono) ---------------------------+
provider webhooks ------> | /webhooks/:provider -> payments: verify, inbox, state machine    |
                          |                         -> outbox -> relay -> ledger journals     |
statement, settlement --> | /api/imports/*      -> reconciliation: parse, import, journal    |
                          | /api/reconciliation -> matching engine -> groups, exceptions     |
web app (React) <-------> | /api/*              -> workbench, exceptions, journals, reports  |
                          +-------------------------------------------------------------------+
                                       |  one PGlite database (ledger_*, payment_*, recon_*)
```

## Packages and their direction

`contracts` <- `shared` <- `ledger` <- `payments` <- `reconciliation` <- `reports` <- `api`. The `web` app depends only on `contracts`. The `simulator` drives the real API in process, exactly as an HTTP client would, and `e2e` drives the production build through a browser.

| Package | Owns |
|---|---|
| `contracts` | Domain keys, provider profiles, rupiah and WIB date helpers, wire types, zod request schemas, API paths |
| `shared` | Version, logger with redaction, `EAppError`, clock, hashing, database client, migration runner |
| `ledger` | `ledger_accounts`, `ledger_journals`, `ledger_postings` and everything that writes or reads them |
| `payments` | `payment_intents`, `payment_transactions`, `webhook_inbox`, `webhook_rejections`, `payment_events`, `outbox_messages` |
| `reconciliation` | `recon_statement_imports`, `recon_statement_lines`, `recon_settlement_*`, `recon_match_groups`, `recon_match_members`, `recon_exceptions` |
| `reports` | Read models over the ledger and the reconciliation tables |
| `api` | Routes, request context, error mapping, presenters, server, outbox relay timer |

Each package that owns tables (`ledger`, `payments`, `reconciliation`) ships its migrations as SQL strings. `applyMigrations` records a checksum per migration in `schema_migrations` and refuses to start if an applied migration's text has changed (`EMigrationChanged`), so migrations are forward only.

## Money and time

- Amounts are integer rupiah in `bigint` columns, read as JavaScript safe integers and guarded by `toRupiah`. Nothing is stored as a float or with decimals
- Business dates are WIB calendar dates (`date` columns). Instants are `timestamptz`. `toWibDate`, `wibDayStart` and `wibEndOfDay` in `contracts/src/dates.ts` are the only conversions
- A journal has two times: `effective_at` (when it counts) and `recorded_at` (when the system learned it). `balancesAt(db, { asOf, knownAt })` answers "what was the balance at `asOf`, as the ledger knew it at `knownAt`"

## Ledger

| Rule | Where it is enforced |
|---|---|
| A journal has at least two postings and they sum to zero | `assertDraftValid` in code, then the deferred constraint triggers `ledger_journal_inserted` and `ledger_posting_inserted`, which run `ledger_check_journal` at commit |
| Journals and postings are never updated, deleted or truncated | `BEFORE UPDATE`, `BEFORE DELETE` and `BEFORE TRUNCATE` triggers raise `LR002` |
| A reversal mirrors its original exactly, once | A trigger checks the mirror (`LR004`) and refuses a reversal of a reversal (`LR003`); a unique constraint on `reverses_journal_id` allows one reversal per journal; code checks both first and answers `ALREADY_REVERSED` |
| A retried write posts once | `idempotency_key` is unique. A repeat with the same request hash returns the stored journal with `replayed: true`; a repeat with a different request is `IDEMPOTENCY_CONFLICT` |

The chart of accounts (`ledger/src/chart.ts`) has 18 accounts: the operating bank account (1101), cash in transit from providers (1110), one clearing account per provider (1121 to 1123), provider claims (1150), fee variance suspense (1160), customer deposits (2101), refunds payable (2102), unidentified receipts suspense (2190), opening equity (3101), sales and sales refunds (4101, 4102), one fee account per channel (5101 to 5103), bank charges (5190) and reconciliation write-offs (5199).

## Payments

### Webhook verification

Each provider adapter verifies the raw request body before anything is parsed. Comparison is constant time (`timingSafeEqual`) and the tolerance defaults to 300 seconds either side.

| Provider (simulated) | Headers | Signed message | Algorithm |
|---|---|---|---|
| QRIS Demo Acquirer | `x-qris-signature: t=<unix>,v1=<hex>` | `<unix>.<raw body>` | HMAC-SHA256, hex |
| Bank Demo VA | `x-timestamp`, `x-signature` | `POST:<path>:<sha256 of body>:<timestamp>` | HMAC-SHA512, base64 |
| Dompet Demo e-wallet | `x-dompet-timestamp`, `x-dompet-signature: v1=<hex>` | `<timestamp>.<raw body>` | HMAC-SHA256, hex |

A rejected request gets the error envelope with 401 (missing or invalid signature, timestamp outside the tolerance) or 400 (unreadable payload), and a row in `webhook_rejections` with the body's SHA-256, never the body itself. An accepted event goes into `webhook_inbox`, unique on (provider, event id); a redelivery only increments `attempts`.

### State machine

Statuses are `pending`, `partially_paid`, `paid`, `expired`, `failed` and `refunded`. `payments/src/state-machine.ts` decides each event with ts-pattern and returns an outcome and the money effects:

- `applied`: the event moved the intent (a capture, a partial capture on a virtual account that allows it, a refund, an expiry)
- `duplicate_payment`: money arrived for an intent that was already paid, so the excess is captured and booked to customer deposits (2101) and an exception is raised
- `duplicate_transaction`: the same provider transaction id again, which changes nothing
- `deferred`: a refund that arrived before its payment, parked in the inbox and replayed after the capture lands
- `ignored_stale`: an expiry or failure that arrives after the intent was paid
- `unknown_intent`: an event for an order this system never created, kept as an orphan

The delivery-order property test sends every scenario's events shuffled and repeated and checks the end state and the ledger effects are the same as in order.

### Outbox

Applying an event writes the intent change, the payment event and an `outbox_messages` row in one transaction. The relay (kicked after each webhook and every two seconds) publishes messages in order and stops at the first failure. Publishing posts a capture journal (debit the provider's clearing account, credit sales, credit customer deposits for any excess) or a refund journal (debit sales refunds, credit clearing) with an idempotency key derived from the provider transaction, so a message published twice still posts once.

## Reconciliation

### Imports

- **Bank statements**: a Bank Demo CSV export (Indonesian number format, credit and debit marks) or an MT940 file. Checks: totals (opening plus lines equals closing, running balances where the format has them), continuity with the previous statement for the same account, and refusal of the same file twice by SHA-256
- **Settlement reports**: the QRIS layout (comma separated, ISO times) and the e-wallet layout (semicolon separated, `dd/mm/yyyy` times). Each batch posts a settlement journal: debit cash in transit for the net payout, debit the channel's fee account for the contracted fee, debit or credit fee variance (1160) for the difference between the fee charged and the contracted fee, credit the clearing account for the gross
- Settlement lines are then matched to captures by provider transaction id. A line with no capture is `unmatched`, a capture settled twice is `duplicate`, and a gross or fee difference is `amount_mismatch`

### Matching engine

`reconciliation/src/engine/` is a pure function from open statement lines and open ledger items to proposals. Items are expected bank credits: one per virtual account payment (paid gross, credited net of a flat fee on the same day) and one per settlement batch or provider cut-off window for QRIS and the e-wallet. Tiers run in order and each consumes what it matches:

| Tier | Matches on | Confidence (per mille) |
|---|---|---|
| Reference | A batch reference, virtual account number or invoice number found in the bank description; amount exact, net of fee, within tolerance, or different | 1000, 990, 980 or 900 |
| Window | A provider settlement credit against the payments captured in that provider's cut-off window; if the totals differ, a bounded search adds or removes up to four boundary payments within three hours of the cut-off | 970, or 920 when adjusted |
| Fuzzy | Amount within 100 rupiah or 0.1 per cent, date within one day of the expected credit, scored 60 per cent amount and 40 per cent date | 600 to 900 |
| Subset | A credit that equals the sum of several open items (2 to 5 of at most 24 candidates, fewest items first, 250,000 node budget, up to three solutions) | 850, lower when ambiguous |

Every proposal carries machine-readable reasons (`reconciliation/src/engine/types.ts`), which the web app turns into sentences. A proposal at 950 or above confirms itself and posts the receipt journal; everything else waits as a suggestion. A rejected suggestion's signature is remembered and never proposed again. A statement line can be in at most one active match: code checks it and a partial unique index on `recon_match_members (scope, member_type, member_id) where active` enforces it.

Confirming a match posts the receipt journal: debit the bank, credit cash in transit (batches) or, for a virtual account payment, debit the bank and the virtual account fee and credit the clearing account.

### Exceptions

Settlement imports and matching runs raise exceptions:

- `unmatched`: a statement line or settlement line nothing explains
- `amount_mismatch`: a match whose difference is beyond tolerance, or a settlement line whose gross or fee differs from the capture or the contract
- `duplicate`: the same bank credit twice, or a payment captured twice
- `late`: an expected bank credit still missing after its expected date plus the provider's grace days

Each exception stores the posting it still needs (account and amount). Resolving it posts an adjusting journal: that posting plus a counter account chosen by the action.

| Action | Counter account |
|---|---|
| Record unidentified receipt | Unidentified receipts suspense (2190) |
| Record bank charge | Bank charges (5190) |
| Record missing capture | Sales (4101) |
| Accept as provider fee | The channel's fee account |
| Claim from the provider | Claims receivable from providers (1150) |
| Refund the customer, return to the provider | Refunds payable (2102) |
| Write off | Reconciliation write-offs (5199) |

An exception is resolved at most once (its idempotency key is `exception:<id>:resolve`), and an unmatched or late exception whose subject later matches is closed automatically, with the matching journal as its resolution.

## Reports

- **Cash position**: per WIB day, the operating account balance, cash in transit, money still owed by providers (clearing balances), the bank statement's closing balance where one exists, and the unreconciled difference
- **Fee analysis**: per channel, captured and settled gross, fees booked at contract, fees actually charged (contract plus variance), the variance and the effective rate in basis points
- **Ageing**: unreconciled statement lines, expected items and open exceptions by age bucket (0 to 1, 2 to 3, 4 to 7, 8 or more days)

## API

| Method and path | Does |
|---|---|
| `GET /health`, `GET /api/health` | Status, service, version, time and database check |
| `POST /webhooks/:provider` | Receive a signed provider webhook |
| `GET /api/meta` | Version, demo clock, statement range, company, team and providers |
| `GET /api/workbench` | Statement lines, open items, groups and their reasons for a period |
| `POST /api/reconciliation/run` | Run the matching engine and exception detection |
| `POST /api/matches`, `POST /api/matches/:id/confirm`, `POST /api/matches/:id/reject` | Manual match, confirm or reject a suggestion |
| `GET /api/exceptions`, `GET /api/exceptions/:id` | Exception queue with counts, one exception with its resolution options and previews |
| `POST /api/exceptions/:id/assign`, `POST /api/exceptions/:id/resolve` | Assign, resolve with an adjusting journal |
| `GET /api/journals`, `GET /api/journals/:id`, `POST /api/journals/:id/reverse` | Journal explorer and reversal |
| `GET /api/accounts` | Chart of accounts with balances as of a date |
| `GET /api/reports/cash-position`, `GET /api/reports/fees`, `GET /api/reports/ageing` | Reports |
| `GET /api/payments`, `POST /api/payments`, `GET /api/payments/:id`, `GET /api/webhooks/stats` | Payment intents, their timelines and webhook statistics |
| `GET /api/imports`, `POST /api/imports/statements`, `POST /api/imports/settlements` | Import history and uploads |

Every request gets a request id (accepted from `x-request-id` when well formed) that is echoed in the response header, the error envelope and every log line of that request. The acting user comes from the `x-actor` header, which the demo web app sets; there is no authentication.

## Web app

React 19, React Router 7 and TanStack Query, built by Vite. `web/src/features/<feature>/` holds a feature's page, components and hooks; pages render and hooks own data and derived state. Filters and the selected row live in the URL, so every view is linkable. Charts are hand-written SVG over measured widths, with a table view and keyboard-reachable hover targets.

## Testing

| Layer | How |
|---|---|
| Invariants | fast-check properties: 13 properties across the ledger, the state machine, webhook signatures, the engine, subset-sum and the file parsers |
| Database rules | Tests against a real PGlite database, including the triggers and unique indexes, from a cached migrated snapshot |
| HTTP | `app.request` against the Hono app: health, error envelope, webhook to journal, import to resolution |
| Browser | Playwright against the production build: every page renders without console errors, a suggestion is confirmed, an exception is resolved, no page overflows at 390 pixels |

## Deployment

A `Dockerfile` and `docker-compose.yml` describe a single container that serves the build on port 8787 with the seeded snapshot. They are validated with `docker compose config` only and have not been run.
