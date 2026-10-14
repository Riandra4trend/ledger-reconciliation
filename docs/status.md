# Status

**Prototype, version 0.1.0.** Everything below runs on this repository's synthetic data. Nothing has been connected to a real bank, payment provider or accounting system.

## Implemented

- Double-entry ledger with an 18-account chart, balanced journals checked in code and by deferred PostgreSQL triggers, immutable journals and postings, reversals as the only correction, idempotency keys with replay and conflict detection, point-in-time and "as known at" balances, daily balances by WIB day, and a journal explorer with search and filters
- Payment intents for three simulated providers (QRIS acquirer, bank virtual account, e-wallet), each with its own webhook signature scheme, timestamp tolerance and replay refusal; a de-duplicating webhook inbox; a rejection log that stores a body hash, not the body; a payment state machine covering partial payments, duplicate payments, out-of-order refunds, stale expiries and orphan events; and a transactional outbox that posts capture and refund journals exactly once
- Imports of a bank statement as CSV or MT940 with totals, running balance, period continuity and duplicate-file checks, and of two provider settlement report layouts, each batch posting a settlement journal with the contracted fee and any fee variance
- A matching engine with reference, provider cut-off window, fuzzy and bounded subset-sum tiers; reasons and a confidence on every proposal; auto-confirmation at 950 per mille and above; rejected suggestions that are never proposed again; manual matching; and a database guarantee that a statement line sits in at most one active match
- An exception queue (unmatched, amount mismatch, duplicate, late) with assignment, resolution options per exception, a preview of the adjusting journal, posting on resolve, and automatic closing when the subject later matches
- Reports: daily cash position, fee analysis per channel against the contracted rate, and ageing, with links from the cash and fee figures to their journals
- Web app: workbench, exceptions inbox, journal explorer, reports, payments and webhooks, imports, with the "Ledger precise" design system, a visible demo clock and version
- Engineering: `GET /health` with the version, JSON logs with redaction and request ids, one error envelope, a deterministic simulator that drives the real API, an MT940 parser and writer, a CI workflow, a Dockerfile and compose file

## Tested, and how

`npm test` runs 129 tests in 27 files with Vitest (two workers). The server tests use a real PGlite database, so triggers, unique indexes and transactions are exercised, not mocked. 13 of the tests are fast-check properties.

| File | Tests | What it shows |
|---|---|---|
| `ledger/src/post-journal.test.ts` | 9 | Balanced posting with numbered postings; unbalanced, short or out-of-range drafts refused in code, and unbalanced or empty journals written straight to the tables refused by the database; idempotent replay and conflict; update, delete and truncate blocked; one mirrored reversal, and a non-mirroring one refused by the database; balances by effective date and as known at a recording time |
| `ledger/src/ledger.property.test.ts` | 4 | Properties, 30 runs each: every posted journal balances and an unbalanced one leaves no trace; a balance at any instant equals the sum of postings effective by then; reversing any subset of journals restores every balance; posting the same request twice changes nothing |
| `ledger/src/list-journals.test.ts` | 3 | Each journal's own total and its movement on a filtered account, lookup by journal number, daily balances carried across WIB days |
| `payments/src/webhook-security.test.ts` | 18 | For each provider: valid signature accepted, altered body refused, wrong secret and missing signature refused, stale and future timestamps refused, malformed payload refused, fresh timestamp on an old signature refused, virtual account signature bound to the path, and a property (200 runs) that any single-character change to a signed body is refused |
| `payments/src/receive-webhook.test.ts` | 7 | A verified payment captured once with its outbox message in the same transaction; a stale replay recorded and refused without touching the inbox; partial virtual account payments and an overpayment kept as customer credit; a second payment held as a duplicate; a refund parked until its payment lands; an expiry after payment ignored; an event for an unknown order acknowledged without moving money |
| `payments/src/delivery-order.property.test.ts` | 1 | Property, 25 runs: whatever order and however often a scenario's events arrive, the intent ends in the same state with the same ledger effects |
| `payments/src/outbox.test.ts` | 3 | A capture published as a balanced journal against the clearing account; exactly one journal when the relay crashes after publishing but before acknowledging; the relay stops at the first failure so a later message never overtakes an earlier one |
| `reconciliation/src/engine/engine.test.ts` | 11 | Reference matches (a batch named in the description, a virtual account credit net of its fee, a short-paid batch left for a person, a duplicate credit flagged); window matches with and without moved boundary payments; fuzzy suggestions with equal candidates side by side; subset-sum finding three payments among twelve candidates and reporting two equal combinations as ambiguous; rejected pairings never proposed again |
| `reconciliation/src/engine/engine.property.test.ts` | 3 | Properties: a statement line or ledger item is never used twice and every line is accounted for once (300 runs); differences are reported honestly and auto-confirmation stays within tolerance (300 runs); the result does not depend on input order (150 runs) |
| `reconciliation/src/engine/subset-sum.property.test.ts` | 1 | Property, 300 runs: subset-sum returns only exact, duplicate-free subsets and finds the smallest planted one, checked against brute force |
| `reconciliation/src/parse/parse.test.ts` | 7 | CSV quoting, including line breaks and delimiters inside quotes; Indonesian and international amounts with credit and debit marks; fractional rupiah refused; properties (100 runs each) that the CSV and MT940 writers round-trip through the parsers; failures that name the row and field |
| `reconciliation/src/parse/settlement.test.ts` | 2 | Property (100 runs) that both settlement layouts round-trip; refusal of a provider without settlement reports |
| `reconciliation/src/imports/imports.test.ts` | 5 | Statement totals and running balances; the same file twice, gaps, overlaps and an opening that is not the last closing refused; settlement batches moved from clearing to in transit at contracted fees with the surcharge booked as fee variance; a repeated batch refused and settled payments the ledger never captured flagged |
| `reconciliation/src/matching/matching.test.ts` | 6 | Reference and window matches confirmed, fuzzy ones suggested, the rest flagged; a balanced receipt for every confirmed match and none for suggestions; nothing new on a second run; the virtual account fee on a confirmed suggestion; rejected pairings never proposed again and manual matching; a second active match refused in code and by the database |
| `reconciliation/src/exceptions/exceptions.test.ts` | 6 | Actions that fit the kind and the direction of the money; a short-paid batch confirmed with the shortfall booked as a fee; an unexplained credit to suspense and a bank fee as a charge; a late settlement claimed and a double payment refunded; assignment, a disallowed action and a second resolution refused; the ledger balanced after every resolution |
| `reports/src/reports.test.ts` | 5 | Cash split by bank, in transit and owed per provider, day by day; what was known at an earlier moment; fees booked against the contracted rate on settled volume; ageing buckets; ageing of ledger items, bank lines and exceptions |
| `simulator/src/seed.test.ts` | 7 | The full synthetic scenario through the real API: deterministic and fictional; QRIS batches credited net except the late and short-paid ones; retries, forged signatures and stale replays among the deliveries; ledger balanced and outbox empty; every forged and replayed webhook rejected; each planted problem raised as the right exception; e-wallet payouts without a report explained by their cut-off window |
| `api/src/app.test.ts` | 5 | Health with the version and an echoed request id; a signed event accepted once, its retry de-duplicated and the capture posted through the outbox; forged or replayed webhooks answered with the error envelope and 401; invalid fields reported with their location; unknown paths answered with a 404 envelope |
| `api/src/flow.test.ts` | 5 | A statement imported once and refused the second time; matching, then a person confirming the suggestion shown on the workbench; an unmatched credit resolved with a previewed journal, once; a journal corrected only by reversal, once; the three reports |
| `web/src/**` (8 files) | 21 | Design token parity and contrast floors, rupiah formatting, the API client's error envelope handling, reason sentences, match details rendering, exception narratives, chart layout, URL state |

Beyond `npm test`:

- `npm run test:e2e`: 4 Playwright tests against the production build in Chrome; every page renders without console errors, a person confirms a suggestion and the receipt journal appears, resolving an exception posts the previewed journal, and no page overflows horizontally at 390 by 844
- `npm run screenshots`: 5 Playwright tests that capture `docs/screenshots/` from the same build
- `npm run lint` (Biome and the dash check), `npm run typecheck` (three TypeScript projects) and `npm run build` pass

The seeded data set behind the demo and the screenshots: 663 synthetic payments, 697 webhook deliveries including retries, 3 forged and 2 stale replays, 145 bank statement lines over two statements (93 in CSV, 52 in MT940), 16 settlement batches with 429 lines, and 792 journals with 1,717 postings and a trial balance of zero. Seeding took 28 to 34 seconds on the development machine (Windows 11, Node 24.19).

## Not validated

- No real data: the bank CSV layout, the MT940 subset, both settlement layouts and all three webhook signature schemes are modelled on common practice and invented for this demo. None has been tested against a real bank or provider file or API
- The accounting treatment (chart of accounts, fees as expenses, the fee variance suspense account, resolution postings) has not been reviewed by an accountant or auditor
- No load, concurrency or soak testing; performance is known only for the synthetic data set above
- No security review or penetration test beyond the webhook verification tests
- Accessibility is checked by contrast tests, keyboard-reachable controls and structure, not by an audit or with screen reader users
- Usability has not been tested with finance staff
- The Docker image has never been built or run; the compose file is only validated with `docker compose config`
- The GitHub Actions workflow has never run: the repository has no remote yet. Its steps are the same npm scripts that pass locally

## Known limits

- No authentication or authorisation. The acting user is an `x-actor` header the demo web app sets from a fixed demo team
- One PGlite database in the API process: a single connection, a single instance, and in-memory state that resets on restart unless `DATABASE_DIR` is set
- Rupiah only. Value added tax on fees and tax withholding are not modelled
- The demo clock starts at 13 October 2026, 09:00 WIB and runs forward from there; reports default to the imported statement range
- The subset-sum search is bounded (24 candidates, 5 items, 250,000 nodes); a credit beyond those bounds is left as a suggestion or an exception for a person
- Reversals from the journal explorer are effective at the time they are posted; back-dated corrections are not offered
- The interface is in English only; Indonesian copy is not provided
- The outbox relay runs on a timer inside the API process, not as a separate worker
