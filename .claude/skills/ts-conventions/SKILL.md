---
name: ts-conventions
description: Apply this repository's TypeScript conventions. Load this BEFORE writing or editing any .ts or .tsx file here, including a one-line change, and re-check it before calling the work done. Covers the React component signature, arrow functions only, no plain strings, the 200-line file limit, logic and UI separation, T/I/E naming prefixes, ts-pattern for conditionals, ts-belt for arrays and objects, typed errors mapped once at the HTTP boundary, explicit return types everywhere and no em or en dashes anywhere.
---

# TypeScript conventions

Non-negotiable rules for every `.ts` and `.tsx` file in this repository. This is the Weaveward engineering standard's ruleset, adapted to a repository without Effect, oRPC or a messages package: the adaptations are called out where they apply.

Read the whole file before writing code, and run through it again before calling the work done. The rule most often missed on the second pass is **no plain strings**.

## React component signature

```tsx
export const ExceptionList: FC<TExceptionListProps> = (props): ReactElement => {
	return <ul>{A.map(props.rows, ...)}</ul>;
};
```

1. The const carries `FC`, or `FC<TProps>` when the component takes props
2. The return type `ReactElement` is written out, even though `FC` implies it
3. Props are never destructured in the parameter list. The parameter is a single `props`, read as `props.rows`

The one case that destructures is a props type with defaults or a rest element, where the destructuring moves to the first line of the body and the rest element is named `rest`:

```tsx
export const Input: FC<ComponentProps<"input">> = (props): ReactElement => {
	const { className, ...rest } = props;
	return <input className={cn("...", className)} {...rest} />;
};
```

## Arrow functions only

Every function is an arrow function assigned to a `const`. The `function` keyword is not used. SQL text inside migration strings (`create function ...`) is SQL, not TypeScript, and is unaffected.

## No plain strings

Every string that carries meaning is named by a constant and referenced from there.

- **User-facing copy** lives in `web/src/messages/<feature>/message.ts`, one `SCREAMING_SNAKE` const object per feature, declared `as const`. A server package that produces sentences keeps them in its own `messages.ts` (`ledger/src/messages.ts`, `reconciliation/src/messages.ts`, `api/src/messages.ts`)
- **Domain keys and enum-like values** (statuses, kinds, account codes, provider ids, error codes, env keys, API paths, log event names) live in a const object near their domain, usually in `contracts/src/keys/`, with the union type derived from it:

```ts
export const EXCEPTION_STATUS = { OPEN: "open", ASSIGNED: "assigned", RESOLVED: "resolved" } as const;
export type TExceptionStatus = (typeof EXCEPTION_STATUS)[keyof typeof EXCEPTION_STATUS];
```

Reference the constant at every call site, including `z.enum(...)`, `match(...).with(...)` arms and object literals. TypeScript does not catch a stale literal in a `.with("open", ...)` arm.

**Exempt:** Tailwind class strings in `className`, HTML and ARIA attribute values (`type="button"`, `role="tab"`), route paths declared to Hono's own router, Drizzle column names in schema definitions, and synthetic fixture data inside tests and the simulator's scenario script.

## File size

200 lines at most per file. Split by responsibility, not by chopping a file in half.

## Separate logic from UI

Components render. Data fetching, mutations, derived state and business logic live in a hook (`use-*.ts`) or a pure function file next to the feature, never inline in JSX.

## No comments

Code reads clearly enough that a comment adds nothing. Rename, extract or restructure instead. Something that genuinely needs explaining (an external constraint, a workaround) belongs in `docs/` or the pull request description.

## Naming prefixes

- `T` for every `type` alias, including object shapes: `TJournalDraft`, `TReconDeps`
- `I` only for a literal `interface`, which this repository does not need
- `E` for enums and error classes: `EAppError`, `EApiError`, `EMigrationChanged`

## No inline object types on inputs

A parameter is never typed with an object literal. Request shapes come from the zod schemas in `contracts/src/wire/requests.ts` (`TResolveBody`, `TManualMatchBody`, `TExceptionQuery`), and a domain function takes exactly that inferred type. Values that are not part of the wire input (an id from the path, the acting user) travel as separate parameters.

```ts
resolveException(deps, id, input: TResolveBody, actor)
```

## ts-pattern for conditionals

Replace `if`/`else` chains, `switch` and nested ternaries with `match(...).with(...).exhaustive()`. Use `.otherwise()` only when a fallback is intentional. A plain ternary for a single true or false branch is fine, and so is a single guard clause that returns or throws early.

## ts-belt for arrays and objects

Use `A` (array), `D` (dict) and `G` (guards) from `@mobily/ts-belt` instead of native `Array.prototype` and `Object.*` methods: `A.map`, `A.filter`, `A.reduce`, `A.find`, `D.toPairs`, `D.values`, `G.isArray`. Native syntax is fine where ts-belt has no equivalent: literals, spread, destructuring, string methods.

ts-belt's ESM build uses directory imports that Node's own loader rejects. Code that runs under Vite, Vitest, tsx or the esbuild bundle is unaffected; the Playwright suite in `e2e/` is compiled as CommonJS for that reason.

## Typed errors at one boundary

This repository has no Effect layer. Domain code throws `EAppError` (`appError(ERROR_CODE.X, details)` from `@lr/shared`) and never builds HTTP responses. `api/src/errors.ts` is the only place an error becomes an HTTP status and the envelope `{"error": {"code", "message", "details", "request_id"}}`. The web app reads that envelope into `EApiError`.

## Explicit return types

Every function, arrow function and method declares its return type, callbacks included:

```ts
A.map(lines, (line: TEngineLine): number => line.amount);
```

## No em or en dashes

U+2014 and U+2013 do not appear anywhere in the repository: code, copy, Markdown, commit messages and pull requests. `npm run lint` runs `scripts/check-dashes.mjs`, which fails on either character. Rewrite the sentence with a comma, a colon, a semicolon, parentheses or a full stop instead.
