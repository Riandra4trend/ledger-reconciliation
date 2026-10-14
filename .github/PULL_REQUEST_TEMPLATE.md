## Type

- [ ] New feature / Refactor / Bug fix / Chore / Docs

## Summary

One short paragraph: what this pull request does and why.

## Changelog

One verb-leading line per change, no implementation detail.

- Added ...
- Fixed ...

## Ledger, migrations and data

Write "None" if nothing applies.

- [ ] Changes a migration (migrations are forward only; add a new one, never edit an applied one)
- [ ] Changes how a journal is posted, reversed or balanced (say which invariant tests cover it)
- [ ] Changes the simulator or the seeded data set (re-run `npm run seed` and `npm run screenshots`)
- [ ] New or renamed env vars (documented in `.env.example`)
- [ ] None

Notes: ...

## Breaking changes and impact

Behaviour that changes for an existing caller or user. Write "None" if not applicable.

- None

## Version

Every pull request bumps the root `package.json` version: patch for a fix, chore or docs change, minor for a feature or a behaviour-changing refactor, major for a breaking change.

- [ ] Root `package.json` version bumped: `0.0.0` -> `0.0.0`

## Verification

- [ ] `npm run lint` passes (Biome and the dash check)
- [ ] `npm run typecheck` passes
- [ ] `npm test` passes
- [ ] `npm run build` passes
- [ ] `npm run test:e2e` passes, if the web app or the API changed
- [ ] `docs/status.md` is still true

## Follow-up

Anything intentionally out of scope. Write "None" if not applicable.
