# Ledger & Reconciliation

A Weaveward prototype for finance teams that take payments through Indonesian channels: a double-entry ledger, verified webhooks from three simulated providers (a QRIS acquirer, a bank virtual account and an e-wallet), settlement and bank statement imports, an explainable matching engine with an exception queue, and a web workbench with reports. TypeScript on Node 24 in npm workspaces, PGlite (PostgreSQL compiled to WebAssembly) through Drizzle, Hono for the API, React 19 with Vite and Tailwind CSS v4 for the web app. Every record in it is synthetic.

This file is the single source of agent instructions and is vendor-neutral. `CLAUDE.md` only imports it.

## Read this before you write

| Before | Read |
|---|---|
| Any `.ts` or `.tsx` change, including a one-line change | `.claude/skills/ts-conventions/SKILL.md`, the full ruleset |
| Ledger, payments, matching or exception logic | `docs/architecture.md` |
| Any colour, type size, spacing, component or chart | `docs/design-system.md`, then `web/src/styles/tokens.css` and `web/src/theme/tokens.ts` |
| A claim about what works | `docs/status.md`, which separates what is tested from what is not validated |
| Running, seeding or testing | `README.md` |

## Layout

| Path | Holds |
|---|---|
| `contracts/` | Domain keys as `SCREAMING_SNAKE` const objects with derived union types, provider profiles, rupiah and WIB date helpers, wire types, zod request schemas and API paths |
| `shared/` | Version, structured JSON logger with redaction, `EAppError`, clock, hashing, and the PGlite database platform with its checksummed migration runner |
| `ledger/` | Chart of accounts, balanced journals, database integrity triggers, reversals, idempotency keys and point-in-time balances |
| `payments/` | Payment intents, the three provider webhook adapters with HMAC verification, the webhook inbox, the payment state machine and the transactional outbox |
| `reconciliation/` | Statement (CSV, MT940) and settlement report parsers, imports, the matching engine, the exception queue and the workbench read model |
| `reports/` | Daily cash position, fee analysis per channel and ageing, all read from the ledger |
| `simulator/` | The deterministic synthetic scenario and the `seed` and `samples` commands |
| `api/` | Hono app: routes, request context, the single error mapping, presenters and the server entry point that also serves the built web app |
| `web/` | React app. `src/features/<feature>/` keeps a feature's components and hooks together, `src/messages/<feature>/message.ts` holds every user-facing sentence, `src/components/` holds shared UI, `src/theme/` and `src/styles/` hold the design tokens |
| `e2e/` | Playwright smoke run and the screenshot capture for `docs/screenshots/` |
| `scripts/` | `.env` generation and the dash check |
| `docs/` | Architecture, design system, status and screenshots |

## Rules

### Code

- Follow `.claude/skills/ts-conventions/SKILL.md` for every TypeScript file, tests included
- Each package exports its TypeScript sources directly (`"exports": { ".": "./src/index.ts" }`); there is no per-package build step
- Run `npm run lint`, `npm run typecheck` and `npm test` before you call a change done

### Money, time and the ledger

- Amounts are integer rupiah stored in `bigint` columns and handled as safe integers; there are no floating point amounts and no decimal places
- Business dates are WIB (UTC+7) calendar dates; instants are stored with their time zone
- A journal's postings sum to zero. Code checks it before writing and a deferred database trigger checks it again at commit
- Journals and postings are never updated or deleted. A correction is a reversal journal that points back to the original
- Every write that can be retried carries an idempotency key, so a retry returns the first result instead of posting twice

### Errors, logging and version

- Domain code throws `EAppError` with a code from `ERROR_CODE`. `api/src/errors.ts` maps it once to an HTTP status and the envelope `{"error": {"code", "message", "details", "request_id"}}`
- Logs are JSON lines from `createLogger` in `@lr/shared`. Every line carries `service`, `version` and `env`, secrets are replaced with `[REDACTED]` and personal fields are masked before writing
- `console` is a lint error in application code; only `scripts/`, `api/scripts/`, `e2e/` and the browser logger may use it
- Every change bumps `version` in the root `package.json`: patch for a fix, chore or docs change, minor for a feature or a behaviour-changing refactor, major for a breaking change. `GET /health` on the API and on the web dev server serves it, and every log line carries it

### Data honesty

- All data is synthetic. "PT Contoh Niaga Digital", "QRIS Demo Acquirer", "Bank Demo VA", "Dompet Demo" and the people in the demo team are fictional, and account numbers start with `777`
- Never present a real company, bank or payment provider as a customer, partner or data source
- `docs/status.md` states what is not validated. Keep it true when you change behaviour

### Writing

- The em dash (U+2014) and the en dash (U+2013) are not used anywhere: code, copy, Markdown, commit messages and pull requests. `npm run lint` fails on either. Rewrite the sentence with a comma, a colon, a semicolon, parentheses or a full stop
- A list item carries no closing full stop, even when it is a full sentence

### Commits and pull requests

- Fill `.github/PULL_REQUEST_TEMPLATE.md` section by section and write "None" rather than deleting a section. Reviews follow `.github/PULL_REQUEST_REVIEW_TEMPLATE.md`
- Commits and pull requests carry no AI attribution: no `Co-Authored-By` trailer for a tool, no "Generated with" footer
- Secrets never go in files. `.env` is ignored; `.env.example` holds placeholders and `npm run env` writes random local secrets

## Commands

Every command is an npm script, and `make <target>` runs the same script where `make` is installed (`make help` lists them).

| npm | make | Does |
|---|---|---|
| `npm run setup` | `make setup` | Install dependencies and write `.env` with random local secrets |
| `npm run seed` | `make seed` | Rebuild the synthetic data set into `.data/demo.tar` |
| `npm run samples` | `make samples` | Write the synthetic statement and settlement files into `samples/` |
| `npm run dev:api` | `make dev-api` | API on port 8787 with reload |
| `npm run dev:web` | `make dev-web` | Web app on port 5173, proxying `/api` to the API |
| `npm run build` | `make build` | Production build of the web app and the API bundle |
| `npm start` | `make start` | Serve the built app and API on port 8787 |
| `npm run lint` | `make lint` | Biome plus the dash check |
| `npm run typecheck` | `make typecheck` | `tsc` for the server packages, the web app and the e2e suite |
| `npm test` | `make test` | Vitest, unit, property, security and API tests, at most two workers |
| `npm run test:e2e` | `make test-e2e` | Playwright smoke run against the production build |
| `npm run screenshots` | `make screenshots` | Recapture `docs/screenshots/` |
| `npm run ci` | `make ci` | Lint, typecheck, test and build, as CI runs them |
| `docker compose config --quiet` | `make docker-config` | Validate `docker-compose.yml` without starting a container |
