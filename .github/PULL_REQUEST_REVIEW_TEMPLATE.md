## Severity legend

- **P0**: Blocker, must be fixed before merge
- **P1**: High, fix or explicitly track before merge
- **P2**: Medium, fix in this pull request or a quick follow-up
- **P3**: Low, optional cleanup

Keep all four sections. Replace the example rows, order findings from P0 to P3, and write "None." when a section is empty. Scope is `This PR` for changes introduced here or `Existing feature` for behaviour that was already there.

## 1. Functional

Correctness, ledger invariants (balanced journals, immutability, idempotency), webhook security, changelog coverage, performance and tests.

| Severity | Scope | File | Finding | Fix |
|----------|-------|------|---------|-----|
| P1 | This PR | `path:line` | ... | ... |

## 2. Clean Code

`.claude/skills/ts-conventions/SKILL.md` and `AGENTS.md` first; general clean code practice where no repository rule applies.

| Severity | Scope | File | Finding | Fix |
|----------|-------|------|---------|-----|
| P3 | Existing feature | `path:line` | ... | ... |

## 3. Feature Suggestions

Non-blocking ideas for the workflow, accessibility and gaps.

| Scope | Suggestion | Why |
|-------|------------|-----|
| This PR | ... | ... |

## 4. Confirmation

List each change, its intent and its risk. Check only confirmed changes; leave an unintended change or an unresolved risk unchecked.

- [x] 1. `path:line`: ...; Intent: ...; Risk / impact: ...
