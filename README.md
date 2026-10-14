# Ledger & Reconciliation

A working prototype of the back office a merchant needs once money arrives through several Indonesian payment channels: an append-only double-entry ledger, verified payment webhooks, settlement and bank statement imports, a matching engine that explains every match it proposes, an exception queue whose resolutions post adjusting journals, and reports read straight from the ledger. Built by Weaveward as a prototype; all data is synthetic.

![Reconciliation workbench: an e-wallet batch settlement matched by subset-sum, with its reasons and confidence](docs/screenshots/01-reconciliation-workbench.png)

## The problem

A merchant that sells through QRIS, bank virtual accounts and an e-wallet sees the same rupiah three times: as a payment webhook, as a line in the provider's settlement report, and as a credit on the bank statement, usually batched, net of a merchant discount rate (MDR) and a day or two later. Webhooks arrive twice, late or out of order. Settlement batches follow the provider's cut-off, not the merchant's calendar day. Bank descriptions get truncated. Finance teams end up matching spreadsheets by hand and cannot say which journal a number on a report came from.

## What it does

- **Ledger**: accounts, journals whose postings must sum to zero (checked in code and by a deferred PostgreSQL trigger), integer rupiah, journals that are never edited or deleted (a database trigger refuses it), reversals as the only correction, idempotency keys on every write, and balances at any point in time, including "as known at" a past moment
- **Payments**: payment intents and webhooks from three simulated providers, each with its own HMAC signature scheme, timestamp tolerance and replay refusal; a de-duplicating inbox; a state machine that reaches the same end state whatever order events arrive in; and a transactional outbox that turns captures and refunds into ledger journals exactly once
- **Reconciliation**: imports of a bank statement (CSV or MT940) and of provider settlement reports (two CSV layouts); a matching engine with exact reference, provider cut-off window, fuzzy amount and date, and bounded subset-sum tiers, each match carrying its reasons and a confidence; and an exception queue (unmatched, amount mismatch, duplicate, late settlement) where a person assigns, chooses a resolution, previews the journal it will post, and resolves
- **Reports**: daily cash position (at the bank, in transit, owed by providers), fee analysis per channel against the contracted rate, and ageing of unreconciled items; the cash and fee tables link each figure to the journals behind it
- **Web app**: workbench, exceptions inbox, journal explorer, reports, payments and webhooks, and imports, in the "Ledger precise" design system described in `docs/design-system.md`

## How it fits together

```
provider webhook -> verify (HMAC, timestamp) -> inbox (de-dup) -> state machine -> outbox -> ledger
settlement report -> import -> settlement journal -> settlement matching -> exceptions
bank statement   -> import -> matching engine -> suggestion or confirmed match -> receipt journal
exception        -> assign -> resolve -> adjusting journal
reports          <- ledger balances and journals
```

The API (Hono) serves the web app (React) from one process on one port. Storage is PGlite, PostgreSQL compiled to WebAssembly, so the whole system runs offline with no database server and no Docker. `docs/architecture.md` has the detail.

## Run it on Windows

You need Node.js 24 and npm. Everything below works in PowerShell or Git Bash, offline once dependencies are installed.

```powershell
npm run setup        # npm install, then writes .env with random local webhook secrets
npm run seed         # builds the synthetic data set into .data\demo.tar (about 30 seconds)
npm run build        # production build of the web app and the API bundle
npm start            # serves http://127.0.0.1:8787
```

Open http://127.0.0.1:8787. The demo clock starts at 13 October 2026, 09:00 WIB, so ages and reports line up with the synthetic data. Changes you make in the browser live in memory and reset on restart; set `DATABASE_DIR` in `.env` to keep them on disk.

For development, run `npm run dev:api` and `npm run dev:web` in two terminals and open http://127.0.0.1:5173. `npm run samples` writes the same synthetic statement and settlement files the seed imports into `samples/`, if you want to look at the formats or import them into an empty database.

## Test it

```powershell
npm test             # Vitest: 129 tests in 27 files, at most two workers
npm run lint         # Biome, plus a check that no em or en dash is in the repository
npm run typecheck    # tsc for the server packages, the web app and the e2e suite
npm run test:e2e     # Playwright smoke run against the production build (uses installed Chrome)
```

The suite covers ledger properties (every journal balances, balances equal the sum of postings at any instant, reversal restores balances, a repeated request changes nothing), webhook security (forged, altered, replayed and stale requests), delivery-order independence of the payment state machine, the matching engine (no statement line used twice, honest differences, order independence, batch settlements by subset-sum), imports, exceptions and their journals, reports and the HTTP API. `docs/status.md` lists every test file and what it proves.

## Status

Prototype. It runs end to end on synthetic data and its core invariants are tested, but it has not met a real bank file, a real provider or a real accountant. `docs/status.md` lists what is implemented, how it is tested, what is not validated and the known limits.

## Screenshots

| | |
|---|---|
| ![Workbench](docs/screenshots/01-reconciliation-workbench.png) | ![Exceptions inbox](docs/screenshots/02-exceptions-inbox.png) |
| ![Journal explorer](docs/screenshots/03-journal-explorer.png) | ![Cash and fee reports](docs/screenshots/04-cash-and-fee-reports.png) |
| ![Payments and webhooks](docs/screenshots/05-payments-and-webhooks.png) | |

Captured at 1440 by 900 by `npm run screenshots` from the production build serving the seeded synthetic data.

## For contributors and agents

`AGENTS.md` holds the repository layout, the rules and the commands.
