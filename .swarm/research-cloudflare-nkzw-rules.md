# Research: safely enabling the temporary-disabled Oxlint rules

Date: 2026-11-28. Repository inspected: `/home/ubuntu/tuffer-ui`. I did not edit application source or configuration.

## 1. Method and primary sources

### Method

I inspected the repository's two lint configs, package versions, TypeScript config, installed package implementations, upstream repository source/tests/READMEs at their current `main` commits, official Oxlint documentation, and upstream typescript-eslint rule documentation where Oxlint links to it as the upstream semantic reference. I also inspected the existing aggregate baseline diagnostics in `.swarm/strict-all-baseline.json` only to classify recurring patterns; this document intentionally does not paste raw worker or lint logs. Small throwaway probes were created only under `/tmp` to validate config semantics; no repository source files were changed.

### Local primary sources inspected

- Repository migration config: `/home/ubuntu/tuffer-ui/oxlint.config.ts` lines 28-53 contain the temporary rule disables; lines 15-27 contain the current scoped `no-console` and button overrides.
- Repository strict target config: `/home/ubuntu/tuffer-ui/oxlint.strict.config.ts` lines 4-49.
- Package versions: `/home/ubuntu/tuffer-ui/package.json` lines 36-51: `@cloudflare/oxlint-config` 0.2.0, `oxlint` 1.95.0, `tsrs` 7.1.0-beta.tsrs4, `typescript` 7.0.2.
- TypeScript project scope: `/home/ubuntu/tuffer-ui/tsconfig.json` lines 22-35.
- Installed Cloudflare preset: `/home/ubuntu/tuffer-ui/node_modules/@cloudflare/oxlint-config/index.js` lines 14-87 and `/home/ubuntu/tuffer-ui/node_modules/@cloudflare/oxlint-config/README.md` lines 62-127.
- Cloudflare migration skill: `/home/ubuntu/tuffer-ui/node_modules/@cloudflare/oxlint-config/skills/migrate-oxlint-config/SKILL.md` lines 8-54.
- Installed nkzw preset: `/home/ubuntu/tuffer-ui/node_modules/@nkzw/oxlint-config/index.js` lines 1-323 and `/home/ubuntu/tuffer-ui/node_modules/@nkzw/oxlint-config/README.md` lines 5-105.
- Installed nkzw plugin rules:
  - `/home/ubuntu/tuffer-ui/node_modules/@nkzw/eslint-plugin/rules/no-instanceof.js` lines 1-24.
  - `/home/ubuntu/tuffer-ui/node_modules/@nkzw/eslint-plugin/rules/require-use-effect-arguments.js` lines 1-47.
- Installed quality plugin entry point and rules:
  - `/home/ubuntu/tuffer-ui/node_modules/@nkzw/oxlint-config/quality/index.js` lines 1-31.
  - `/home/ubuntu/tuffer-ui/node_modules/@nkzw/oxlint-config/quality/rules/no-known-value-widening.js` lines 264-462.
  - `/home/ubuntu/tuffer-ui/node_modules/@nkzw/oxlint-config/quality/rules/no-array-filter-map.js` lines 7-46.
  - `/home/ubuntu/tuffer-ui/node_modules/@nkzw/oxlint-config/quality/rules/no-unsafe-dictionary-type.js` lines 108-153.
  - `/home/ubuntu/tuffer-ui/node_modules/@nkzw/oxlint-config/quality/rules/no-chained-type-assertions.js` lines 48-74.
  - `/home/ubuntu/tuffer-ui/node_modules/@nkzw/oxlint-config/quality/rules/no-unknown-returns.js` lines 25-64.
  - Shared classification logic: `/home/ubuntu/tuffer-ui/node_modules/@nkzw/oxlint-config/quality/shared/dictionary-types.js` lines 238-320 and 441-465.
  - Shared local type-binding/alias indexing: `/home/ubuntu/tuffer-ui/node_modules/@nkzw/oxlint-config/quality/shared/type-alias-resolution.js` lines 1-80.
- Oxlint config type declarations: `/home/ubuntu/tuffer-ui/node_modules/oxlint/dist/index.d.ts` lines 17, 271-273, 483-513, 5574-5595, 5623-5675, and 7105-7119.
- Oxlint configuration schema JS-plugin stability note: `/home/ubuntu/tuffer-ui/node_modules/oxlint/configuration_schema.json` line 59.
- Installed `tsrs` README: `/home/ubuntu/tuffer-ui/node_modules/tsrs/README.md` lines 26-45 and 70-82, plus `tsrs --version` output identifying TypeScript 7.1.0-beta.

### Upstream primary sources inspected

- Cloudflare preset repository, cloned at commit `4dd1bb82e63eac925f31917f22d09a8650b26bd5` (the 0.2.0 release commit):
  - <https://github.com/cloudflare/oxlint-config/blob/4dd1bb82e63eac925f31917f22d09a8650b26bd5/README.md>
  - <https://github.com/cloudflare/oxlint-config/blob/4dd1bb82e63eac925f31917f22d09a8650b26bd5/index.js>
  - <https://github.com/cloudflare/oxlint-config/blob/4dd1bb82e63eac925f31917f22d09a8650b26bd5/skills/migrate-oxlint-config/SKILL.md>
  - <https://github.com/cloudflare/oxlint-config/blob/4dd1bb82e63eac925f31917f22d09a8650b26bd5/test/preset.test.js>
- nkzw Oxlint preset repository, cloned at commit `4ee35642f3521b8480e3187a5c1910bbbf539949` (v4.1.0):
  - <https://github.com/nkzw-tech/oxlint-config/blob/4ee35642f3521b8480e3187a5c1910bbbf539949/README.md>
  - <https://github.com/nkzw-tech/oxlint-config/blob/4ee35642f3521b8480e3187a5c1910bbbf539949/index.js>
  - <https://github.com/nkzw-tech/oxlint-config/tree/4ee35642f3521b8480e3187a5c1910bbbf539949/quality>
  - <https://github.com/nkzw-tech/oxlint-config/blob/4ee35642f3521b8480e3187a5c1910bbbf539949/test/type-aware.test.js>
  - <https://github.com/nkzw-tech/oxlint-config/blob/4ee35642f3521b8480e3187a5c1910bbbf539949/test/type-bindings.test.js>
  - <https://github.com/nkzw-tech/oxlint-config/blob/4ee35642f3521b8480e3187a5c1910bbbf539949/bench/rules.bench.js>
- nkzw ESLint plugin repository, cloned at commit `4a57a1733c39ff7ba85c1fe18e737e1bb7692cb4`:
  - <https://github.com/nkzw-tech/eslint-plugin/blob/4a57a1733c39ff7ba85c1fe18e737e1bb7692cb4/rules/no-instanceof.js>
  - <https://github.com/nkzw-tech/eslint-plugin/blob/4a57a1733c39ff7ba85c1fe18e737e1bb7692cb4/rules/require-use-effect-arguments.js>
  - <https://github.com/nkzw-tech/eslint-plugin/blob/4a57a1733c39ff7ba85c1fe18e737e1bb7692cb4/test.js>
- Official Oxlint type-aware guide: <https://oxc.rs/docs/guide/usage/linter/type-aware>
- Official Oxlint ignore-file guide: <https://oxc.rs/docs/guide/usage/linter/ignore-files>
- Official Oxlint tsrs announcement: <https://oxc.rs/blog/2026-11-17-faster-type-aware-linting-with-tsrs>
- Official Oxlint stable type-aware release notes: <https://oxc.rs/blog/2026-07-22-type-aware-linting-stable>
- Oxlint rule documentation:
  - <https://oxc.rs/docs/guide/usage/linter/rules/typescript/no-unsafe-type-assertion.html>
  - <https://oxc.rs/docs/guide/usage/linter/rules/typescript/no-non-null-assertion.html>
  - <https://oxc.rs/docs/guide/usage/linter/rules/typescript/no-misused-promises.html>
  - <https://oxc.rs/docs/guide/usage/linter/rules/typescript/no-floating-promises.html>
  - <https://oxc.rs/docs/guide/usage/linter/rules/typescript/no-unsafe-assignment.html>
  - <https://oxc.rs/docs/guide/usage/linter/rules/typescript/no-unsafe-member-access.html>
  - <https://oxc.rs/docs/guide/usage/linter/rules/typescript/no-unsafe-return.html>
  - <https://oxc.rs/docs/guide/usage/linter/rules/typescript/no-unsafe-call.html>
  - <https://oxc.rs/docs/guide/usage/linter/rules/unicorn/consistent-function-scoping.html>
  - <https://oxc.rs/docs/guide/usage/linter/rules/eslint/no-empty.html>
  - <https://oxc.rs/docs/guide/usage/linter/rules/oxc/no-accumulating-spread.html>
- Upstream typescript-eslint semantic references linked by Oxlint:
  - <https://typescript-eslint.io/rules/no-unsafe-type-assertion/>
  - <https://typescript-eslint.io/rules/no-floating-promises/>
  - <https://typescript-eslint.io/rules/no-misused-promises/>
  - <https://typescript-eslint.io/rules/no-unsafe-assignment/>
  - <https://typescript-eslint.io/rules/no-unsafe-call/>
  - <https://typescript-eslint.io/rules/no-unsafe-member-access/>
- Official issue trackers checked on 2026-11-28: Cloudflare's `oxlint-config`, nkzw's `oxlint-config`, and nkzw's `eslint-plugin` each showed zero open issues. That means there was no upstream issue evidence justifying a repository-wide exception. Relevant upstream trackers:
  - <https://github.com/cloudflare/oxlint-config/issues>
  - <https://github.com/nkzw-tech/oxlint-config/issues>
  - <https://github.com/nkzw-tech/eslint-plugin/issues>
  - <https://github.com/oxc-project/tsrs/issues>

## 2. Facts that control the migration

1. `@cloudflare/oxlint-config` is intentionally stricter than `@nkzw/oxlint-config`. Cloudflare spreads nkzw, then enables strict null/assertion/unsafe/promise rules as errors in `/node_modules/@cloudflare/oxlint-config/index.js` lines 50-86.
2. The nkzw preset loads the `@nkzw` and `quality` JS plugins and sets `options.typeAware: true` plus `reportUnusedDisableDirectives: 'error'` in `/node_modules/@nkzw/oxlint-config/index.js` lines 12-29. The upstream type-aware test proves these options and rules are inherited through `extends`; the project does not need to duplicate them.
3. Oxlint's own type declarations say `typescript` includes `@typescript-eslint` (see `/node_modules/oxlint/dist/index.d.ts` line 17). A throwaway probe confirmed the two spellings canonicalize to the same `typescript(...)` diagnostic namespace and that a later spelling can override the earlier one. This is not theoretical in the current migration config: it disables `typescript/no-floating-promises` in root rules **and** disables `@typescript-eslint/no-floating-promises` again in a TypeScript override. Both entries must be removed when enabling that one rule; otherwise the override can keep it off. Project-level additions should use the canonical documented `typescript/` prefix consistently and never duplicate both spellings.
4. Oxlint's official type-aware guide says `tsrs` and `tsgolint` share the same Oxlint CLI/config surface. Oxlint automatically uses `tsrs` when installed; keep `tsrs` installed and keep type-aware enabled through the inherited root `options.typeAware: true`. The installed `tsrs` README lines 72-82 independently confirms that Oxlint 1.92+ finds `tsrs-lint` when `tsrs` is installed.
5. Type-aware linting is close to typescript-eslint coverage but not identical or complete. The official guide warns that coverage is incomplete and very large projects can have high memory use. Therefore lint is not a replacement for `tsc --noEmit`. Cloudflare's README lines 86-87 also says Oxlint does not report TypeScript compiler errors by default; keep `bun run typecheck` in CI or deliberately set `options.typeCheck: true`. This repository already has `typecheck: tsc --noEmit`, so the low-risk final shape is **not** to enable `typeCheck` inside lint. There is also an explicit version skew: installed `tsrs` identifies itself as TypeScript `7.1.0-beta` (`7.1.0-beta.tsrs4`) while the project's compiler package is TypeScript `7.0.2`; if semantic results ever disagree, the compiler/typecheck command and upstream conformance issue should be investigated rather than suppressing the lint rule blindly.
6. Oxlint `extends` objects merge first-to-last, with later configurations overriding earlier ones (`/node_modules/oxlint/dist/index.d.ts` lines 494-511). Project `rules` and later `overrides` can therefore customize the preset without copying it.
7. Cloudflare's migration process is explicitly one rule per commit: remove one temporary disable, fix all findings, rerun lint, run relevant tests/typechecks, and commit that rule with its fixes. See `/node_modules/@cloudflare/oxlint-config/skills/migrate-oxlint-config/SKILL.md` lines 32-47. Do not enable all 18 rules in one unreviewable commit.
8. The current root `tsconfig.json` explicitly scopes `include` rather than using `**/*`, which is the right direction for type-aware performance. It currently names `oxlint.config.ts` but not `oxlint.strict.config.ts`. If two configs remain, include both or ignore the non-root migration-only config consistently. Better: finish the migration with one canonical root config so there is no drift.
9. Type-aware program construction is independent of Oxlint's file discovery. `tsconfig` inclusion controls correct project resolution and performance; it is not a lint suppression mechanism. Use `ignorePatterns` for files that should not be linted.
10. The `quality/*` and `@nkzw/*` rules are JavaScript-plugin rules, not tsrs type-aware rules. Their “type” analysis is deliberately syntactic and local: they index visible aliases/imports/scopes rather than querying TypeScript's checker. That makes them fast but also means they can intentionally reject patterns even when the checker would consider them technically valid. Oxlint's schema marks JS plugins alpha/non-semver, so keep `oxlint`, `@nkzw/oxlint-config`, and `@nkzw/eslint-plugin` upgrades deliberate and tested together.

## 3. What each temporary-disabled rule catches and how to fix it here

The structured strict-all baseline snapshot at `.swarm/strict-all-baseline.json` (created 2026-11-28 07:23 UTC while other migration work was already changing the tree) contained exactly these aggregate counts. Treat them as migration-sizing evidence, not stable line-number truth:

| Rule                                  | Snapshot count |
| ------------------------------------- | -------------: |
| `typescript/no-unsafe-type-assertion` |             50 |
| `typescript/no-non-null-assertion`    |             37 |
| `quality/no-known-value-widening`     |             33 |
| `unicorn/consistent-function-scoping` |             15 |
| `typescript/no-misused-promises`      |             14 |
| `eslint/no-empty`                     |             11 |
| `quality/no-array-filter-map`         |              9 |
| `typescript/no-unsafe-member-access`  |              8 |
| `typescript/no-floating-promises`     |              6 |
| `typescript/no-unsafe-assignment`     |              6 |
| `quality/no-unsafe-dictionary-type`   |              6 |
| `@nkzw/no-instanceof`                 |              3 |
| `oxc/no-accumulating-spread`          |              2 |
| `typescript/no-unsafe-return`         |              2 |
| `quality/no-chained-type-assertions`  |              1 |
| `quality/no-unknown-returns`          |              1 |
| `typescript/no-unsafe-call`           |              1 |
| `@nkzw/require-use-effect-arguments`  |              1 |

### TypeScript type-safety rules

#### `typescript/no-unsafe-type-assertion`

**Intent.** Disallow assertions that narrow a type, including assertions away from `any`. Narrowing assertions bypass the checker; broadening assertions are less dangerous because they discard rather than invent information. Oxlint and typescript-eslint both recommend type guards instead.

**Recurring repository patterns.** The baseline concentrated in five places: string literals/string arrays or loosely typed rows narrowed to finite demo/domain contracts; `EventTarget`/`Element` narrowed to `HTMLElement`/`Node`/`HTMLButtonElement`; `JSON.parse`, fetch `.json()`, generated server output, and Vite SSR module results narrowed from `any`; third-party/dynamic module values narrowed to a module type; and a small number of specialized cases such as the generic range-slider union and binary stream chunks.

**Recommended fixes.**

- For string unions in demos and component state, define the value set once and validate before use:

  ```ts
  const segments = ["bonding", "mix", "strategy", "workshops"] as const;
  type Segment = (typeof segments)[number];

  function isSegment(value: string): value is Segment {
    return segments.some((segment) => segment === value);
  }
  ```

  Then branch on `isSegment(value)` instead of `value as Segment`.

- For JSON embedded in HTML, `sessionStorage`, fetch responses, and generated server bundles, first assign the parse result as `unknown` and validate it with a named predicate/schema. Treat validation as a boundary function owned by the data type, not as scattered inline checks.
- For DOM events in React, prefer typed `currentTarget` and parameterized React event types. Use identity comparisons where possible; for example, `radios.findIndex((radio) => radio === document.activeElement)` avoids both `instanceof` and an assertion when testing whether the active element is one of a known set. Where only an attribute is needed, prefer `element.getAttribute("data-cell")` over asserting `HTMLElement` merely to use `.dataset`.
- Where a true DOM boundary remains, centralize truthful capability predicates rather than duplicating ad hoc class assertions: `isElement`/`isNode` for browser objects and minimal interfaces such as `Element & { focus(): void }` when focus restoration is the real requirement. Validate observable structure/brand behavior in one shared helper and document what it proves. For binary stream chunks, prefer built-in type guards such as `ArrayBuffer.isView(chunk)` over asserting `Uint8Array`.
- For generic components such as the range-slider case, redesign the prop types around discriminated unions or overloads so the generic cannot be instantiated with a subtype the implementation does not actually support.

**Anti-patterns.** `value as unknown as T`; `JSON.parse(x) as T`; `(event.target as HTMLElement).closest(...)`; assertions introduced only to satisfy `no-unsafe-assignment`; `satisfies` treated as runtime validation; assertions hidden inside tiny helper functions that do not actually validate; broad file-level disables.

#### `typescript/no-non-null-assertion`

**Intent.** Disallow postfix `!` because it tells TypeScript to ignore `null`/`undefined` without runtime evidence.

**Recommended fixes.**

- Prefer control-flow narrowing, early returns, optional chaining, nullish coalescing, or explicit defaulting.
- For values that must exist, use an invariant/assertion helper that throws when absent. Check both `value === null` and `value === undefined`; do not use loose `== null`, because Cloudflare's `eqeqeq` intentionally applies to null checks (Cloudflare README lines 105-106):

  ```ts
  function invariant<T>(value: T, message: string): asserts value is NonNullable<T> {
    if (value === null || value === undefined) {
      throw new Error(message);
    }
  }
  ```

- Be careful with falsy-but-valid values. For a map lookup that can store `0`, `false`, or an empty string, test `=== undefined` rather than truthiness.

**Anti-patterns.** Replacing `x!` with `x as NonNullable<typeof x>`; optional chaining that silently changes behavior; defaulting to a dummy object; claiming a value is present because it “should” be without enforcing it.

#### `typescript/no-misused-promises`

**Intent.** Catch promises used in conditionals/spreads or returned from functions whose contextual return type is `void`. In this repository almost all baseline findings were promise-returning React event handlers or copy callbacks.

**Preferred React fix.** Do not pass a bare `async` function to a void-returning event prop. Use a synchronous wrapper whose body starts and handles the promise:

```tsx
function copy() {
  navigator.clipboard.writeText(value).then(
    () => setCopied(true),
    () => setCopied(false), // or expose a real error state
  );
}

<button type="button" onClick={copy}>
  Copy
</button>;
```

An async wrapper is acceptable if it owns rejection handling:

```tsx
<button
  type="button"
  onClick={() => {
    void (async () => {
      try {
        await navigator.clipboard.writeText(value);
        setCopied(true);
      } catch {
        // Clipboard access can be denied; keep the UI in its uncopied state.
      }
    })();
  }}
>
  Copy
</button>
```

The first form is usually clearer. Promise values in conditionals must be awaited; promise objects must not be spread as data. For timer callbacks, object properties, and non-JSX callbacks—the non-attribute cases that a JSX-only exception would not cover—use a block body so the callback does not accidentally return the promise it starts.

**Anti-patterns.** Bare `onClick={async ...}`; `void promise` with no rejection handling; empty `.catch()` or `.catch(() => {})` whose only purpose is suppression; changing an API return type to `any`/`Promise<void>` just to satisfy the rule.

#### `typescript/no-floating-promises`

**Intent.** Require every promise statement to be awaited, returned, `.then`ed with both fulfillment and rejection handlers, `.catch`ed with a rejection handler, combined through `Promise.all`/related combinators, or explicitly `void`ed. Default `ignoreVoid` is `true`.

**Recommended fixes.**

- Await or return the promise when sequencing matters.
- In effects and event callbacks, terminate chains with a real rejection handler. `.then(onFulfilled, onRejected)` and `.catch(onRejected)` are both valid; choose the one that preserves the intended sequencing.
- Use `void` only to document deliberate fire-and-forget behavior after considering rejection. It is not an error-handling strategy.
- For the recurring source-loading/star-count patterns, prefer a chain that handles both data and failure rather than a bare `.then(...)`.

**Anti-patterns.** Enabling `ignoreIIFE` or broad `allowForKnownSafeCalls`/`allowForKnownSafePromises` entries merely to finish migration; using `void` indiscriminately; empty rejection handlers; creating arrays of promises without `Promise.all`/`allSettled`; relying on global unhandled-rejection logging as application behavior.

#### `typescript/no-unsafe-assignment`

**Intent.** Disallow assigning `any` or unsafe generic instantiations into variables/properties. The main repository sources are `.json()`, `JSON.parse`, dynamic server-module imports, and Vite's `ssrLoadModule` result; the baseline also had one incompatible generic/container assignment in chart code, which should be fixed by aligning the generic types rather than casting.

**Recommended fixes.** Capture external input as `unknown`, then validate. `any` assigned explicitly to `unknown` is allowed because it stops the unchecked spread of `any`; that is the correct first step, followed by a type predicate. For Vite SSR modules and generated bundles, define a typed module contract and validate the exported functions/data shape before use. This strict-preset-clean shape is appropriate for `scripts/prerender.mts`:

```ts
type ServerModule = {
  getStaticRoutes: () => Array<Route>;
  loadStaticData: (path: string) => Promise<StaticData>;
  renderApp: (path: string, data: StaticData) => Promise<string>;
};

function isServerModule(value: unknown): value is ServerModule {
  return (
    typeof value === "object" &&
    value !== null &&
    "getStaticRoutes" in value &&
    typeof value.getStaticRoutes === "function" &&
    "loadStaticData" in value &&
    typeof value.loadStaticData === "function" &&
    "renderApp" in value &&
    typeof value.renderApp === "function"
  );
}

const loaded: unknown = await import(serverUrl);
if (!isServerModule(loaded)) {
  throw new Error("dist-server/entry-server.js does not match the expected contract");
}
```

Runtime checks cannot prove parameter/return types, so the type predicate remains a trust boundary; its job is to fail fast on a stale/malformed bundle and keep `any` out of the rest of the program.

**Anti-patterns.** Assigning `.json()` directly to an inferred variable; `as T` instead of validation; `Record<string, any>` DTOs; test-only unsafe patterns copied into production components.

#### `typescript/no-unsafe-member-access`

**Intent.** Disallow property access through `any`. In the baseline this appeared in GitHub API payloads and generated server-module property access.

**Recommended fix pattern for API payloads:**

```ts
function starCount(value: unknown): number | null {
  if (typeof value !== "object" || value === null || !("stargazers_count" in value)) {
    return null;
  }
  const count = value.stargazers_count;
  return typeof count === "number" && Number.isFinite(count) ? count : null;
}

const payload: unknown = await response.json();
return response.ok ? starCount(payload) : null;
```

**Anti-patterns.** Optional chaining over `any` as a permanent solution; enabling `allowOptionalChaining` except as a temporary migration aid; bracket access to evade the rule.

#### `typescript/no-unsafe-return`

**Intent.** Prevent functions from returning `any` and shifting type unsoundness to callers.

**Recommended fixes.** Parse/validate inside the function and return a named domain type. Functions whose contract is genuinely opaque should expose `unknown`, but note that `quality/no-unknown-returns` intentionally forbids exposing bare `unknown` in this repository's strict preset; parse to a domain type instead.

**Anti-patterns.** `return value as T`; propagating `any[]`; changing the declared return type to `any`.

#### `typescript/no-unsafe-call`

**Intent.** Disallow calling values of type `any` or the broad unsafe `Function` type.

**Recommended fixes.** Model callbacks and dynamically loaded functions with precise signatures. At module boundaries, validate presence and basic shape, then use a typed contract. Remember that `typeof value === "function"` proves only callability, not parameter or return types; do not treat it as proof of a particular signature.

**Anti-patterns.** `(value as any)(...)`; broad `Function` types; runtime dynamic dispatch with no named interface; try/catch used as a substitute for a contract.

### `quality/*` rules

#### `quality/no-known-value-widening`

**Intent.** The implementation detects syntactically known values (object/array/function/class/new/literal/template expressions and stable const evidence) flowing into explicit `unknown`, `object`, anonymous-object, open-dictionary, or generic-container targets that discard useful evidence. It also understands visible aliases and some predicate-call flows. The diagnostic text recommends inference, `satisfies`, or a named owner contract.

**Recurring repository pattern.** Many keyboard/action maps are written as:

```ts
const keys: Record<string, () => void> = {
  ArrowDown: () => {},
  ArrowUp: () => {},
};
```

That annotation is convenient for arbitrary string indexing but erases the finite known keys.

**Recommended fixes.**

- Use `satisfies` without a widening variable annotation:

  ```ts
  const keyHandlers = {
    ArrowDown: () => move(1),
    ArrowUp: () => move(-1),
  } satisfies Record<string, () => void>;
  ```

  This validates the value contract while preserving exact keys.

- For small finite maps, use a lookup that needs no assertion or type predicate:

  ```ts
  const handler = Object.entries(keyHandlers).find(([key]) => key === event.key)?.[1];
  handler?.();
  ```

  If direct indexing matters in a hot path, a centralized `isKeyOf` type predicate using `Object.hasOwn` is acceptable for locally owned exact literals; do not treat it as proof that an arbitrary structural object has no keys outside its static type.

- If the object genuinely is an open dynamic dictionary, define a named owner/schema type with a concrete value type instead of annotating a literal as an open dictionary. A `Map<string, ConcreteValue>` can also be appropriate when keys are intentionally unbounded; construct it with precise entry types rather than widening object literals.

**Anti-patterns.** `as Record<string, ...>` to silence the rule; aliases that conceal `unknown`/`object`; `satisfies` used as runtime validation of external data; adding an index signature solely to keep untyped string access convenient.

#### `quality/no-array-filter-map`

**Intent.** Disallow adjacent eager `filter`/`map` or `map`/`filter` passes over known arrays. The rule message suggests lazy iterator helpers where supported or a single `flatMap`/mutating reducer, and explicitly says to preserve callback ordering, indexes, and filtering semantics.

**Recommended fixes.**

- When callbacks do not use the index/array arguments, `flatMap` is often sufficient:

  ```ts
  items.flatMap((item) => (keep(item) ? [transform(item)] : []));
  ```

- For clearer or index-sensitive logic, use one loop and push accepted transformed values. This is the safest choice when broad browser support matters.
- Iterator helpers (`.values().filter(...).map(...).toArray()`) avoid intermediate arrays, but this repository's `tsconfig.json` currently targets ES2022. Do not treat them as the default registry rewrite unless the browser/runtime support target is deliberately updated; a loop or semantics-preserving `flatMap` is safer for copyable component code.

**Important semantic caution.** In `array.filter(pred).map(fn)`, `fn` receives the post-filter index. In `flatMap`, the callback receives the original pre-filter index. Do not use `flatMap` blindly when either callback depends on index or the original array argument.

**Anti-patterns.** Chaining even more passes; mutating the input array; changing callback ordering or index semantics just to satisfy the rule.

#### `quality/no-unsafe-dictionary-type`

**Intent.** Reject dictionary contracts whose direct value type is `unknown`, `any`, `object`, `{}`, or a union/alias containing one of those escape hatches. The implementation follows visible aliases, mapped types, `Record`, `Pick`/`Omit`, and transparent wrappers such as `Readonly`/`Partial`.

**Recurring repository patterns.** Tool-call arguments/results, coding-agent payload dictionaries, and SEO metadata dictionaries used `Record<string, unknown>` or equivalent.

**Recommended fixes.**

- Use a concrete domain value type. For JSON-like data, a recursive `JsonValue` type is concrete and is much better than `unknown`:

  ```ts
  type JsonValue =
    | string
    | number
    | boolean
    | null
    | JsonValue[]
    | { [key: string]: JsonValue };
  ```

- For tool input/output, prefer discriminated unions keyed by tool name or schema-derived contracts. If third-party payloads are genuinely opaque, parse them at the boundary into the fields the component actually uses.
- For SEO metadata, enumerate supported keys or define a value union of primitive metadata values rather than exposing arbitrary unknown values.

**Anti-patterns.** `Record<string, any>`; public APIs typed as `Record<string, unknown>`; `{}` as a value type; moving the same unsafe dictionary behind a type alias.

#### `quality/no-chained-type-assertions`

**Intent.** Disallow nested `as`/angle-bracket assertions, including parenthesized chains. Chains made only of const assertions are permitted.

**Recommended fixes.** Keep the precise type from the beginning or parse boundary input once into a named domain type. The one baseline occurrence was a dynamic module assertion chain; a typed module contract plus validation removes the need for the chain.

**Anti-patterns.** `value as unknown as T`; inserting `as unknown` to bypass `no-unsafe-type-assertion`; nested parenthesized assertions; multiple partial assertions each hiding a different type mismatch.

#### `quality/no-unknown-returns`

**Intent.** Disallow explicit function contracts returning `unknown` or `Promise<unknown>`, including aliases/unions resolving to unknown.

**Recommended fixes.** Parse once at the boundary and return a named domain type. In `scripts/prerender.mts`, do not type `loadStaticData` as returning `Promise<unknown>` merely because the generated bundle is untyped; model it as the app's actual static-data contract and validate the module boundary.

**Anti-patterns.** `type Result = unknown` aliases; `Promise<unknown>` public contracts; returning `unknown` internally and then asserting at every caller.

### Other temporary rules

#### `unicorn/consistent-function-scoping`

**Intent.** Move functions that capture nothing to the highest useful scope so they are not recreated and are easier for readers/engines to optimize. Oxlint's implementation ignores functions containing JSX element references and IIFEs, and can check arrow functions.

**Recommended fixes.** Hoist pure helpers such as clamp/format/math/ramp functions to module scope. If the function captures props/state either keep it inside or make dependencies explicit; do not hoist and secretly close over module-global mutable state. In React, this also reduces unnecessary function identity churn.

**Anti-patterns.** Artificially referencing an outer variable to suppress the rule; moving functions that depend on component-local types or closures without preserving behavior; broad file disables because one helper legitimately belongs inside.

#### `eslint/no-empty` (configured as core `no-empty`)

**Intent.** Disallow empty blocks, which usually indicate incomplete refactoring. `allowEmptyCatch` exists but defaults to false; Oxlint's diagnostic help says to remove the block or add a comment inside it.

**Recommended fixes.** Implement the missing behavior or delete the block. For deliberate browser/storage/clipboard failures, either use fallback behavior or write a concise comment in the catch explaining why ignoring the failure is correct. A comment is enough for this rule, although error-handling quality should still be reviewed.

**Anti-patterns.** Empty `catch {}` as a suppression mechanism; enabling `allowEmptyCatch` globally merely to avoid writing explanations; logging every ignored error in a way that creates `no-console` noise.

#### `oxc/no-accumulating-spread`

**Intent.** Prevent spreading object/array accumulators in `reduce` or loops because each iteration copies the growing accumulator, potentially causing quadratic time and memory.

**Recommended fixes.** Mutate a fresh locally owned accumulator and return it, or express the transformation as `map`/`flatMap` where possible:

```ts
const rows = items.reduce<Array<Row>>((accumulator, item) => {
  accumulator.push(toRow(item));
  return accumulator;
}, []);
```

The Oxlint documentation's concise `acc.push(...)` example illustrates mutation but is not a valid reducer body by itself because `push` returns a number; use a block and `return accumulator` unless the method being used genuinely returns the accumulator.

**Anti-patterns.** `{ ...accumulator, [key]: value }` or `[...accumulator, item]` in every iteration; `Object.assign({}, accumulator, ...)` or array copy methods inside reducers. These latter forms are exactly why the already-enabled complementary `quality/no-reduce-accumulator-copy` exists.

#### `@nkzw/require-use-effect-arguments`

**Intent.** Require an explicit second argument when React's imported `useEffect` is called. The upstream test shows that `[]`, `[dep]`, and even explicit `undefined` are accepted, while omission is reported. The implementation tracks direct named imports (including aliases) and default-import member calls such as `React.useEffect`; it does not track namespace imports or an unimported global `useEffect` because their provenance is not the direct import forms it recognizes.

**Recommended fixes.** Supply the correct dependency array after understanding the effect. `react/exhaustive-deps` remains complementary: it validates the contents of the dependency array, while this rule forces the author to make the omission/explicitness decision. If running after every render is truly intended, pass `undefined` explicitly and document why; that is rare in this codebase.

**Anti-patterns.** Blindly adding `[]` and thereby changing behavior; removing dependencies to silence `react/exhaustive-deps`; using effects for derived state that belongs in render or event handlers.

#### `@nkzw/no-instanceof`

**Intent.** Ban `instanceof` except when the right-hand identifier ends in `Error` or `Exception`. nkzw's README describes `instanceof` as a problematic pattern that pushes developers toward more robust patterns; the implementation's exception recognizes ordinary error-class checks.

**Recurring repository patterns.** Two helpers normalized `Date | string | number` with `instanceof Date`; one control tested `document.activeElement instanceof HTMLButtonElement`.

**Recommended fixes.**

- Prefer narrowing the data contract. For component inputs, accept timestamps as `number` or ISO `string` and normalize once at the boundary; do not propagate a union that requires runtime class detection throughout the component.
- Use identity and type-safe DOM APIs before reaching for class checks. For the active-element case, compare against known radio elements (`findIndex((radio) => radio === activeElement)`) rather than testing the element class.
- If actual `Date` object input must remain part of the public API, use one central, documented cross-realm-safe predicate rather than duplicating checks. A robust implementation can probe the `Date` internal slot without `instanceof`:

  ```ts
  export function isDate(value: unknown): value is Date {
    if (typeof value !== "object" || value === null) {
      return false;
    }
    try {
      Date.prototype.getTime.call(value);
      return true;
    } catch {
      return false;
    }
  }
  ```

  This pattern passed a strict Cloudflare-preset probe without `no-instanceof`, `no-unsafe-call`, or `no-empty` findings when used/exported normally. Reserve a narrow inline suppression for cases where even this shared boundary utility is not appropriate; do not disable `@nkzw/no-instanceof` file-wide.

- Error and exception checks do not need suppressions: `value instanceof Error`, `CustomError`, `Exception`, or `CustomException` are explicitly allowed by the implementation.

**Anti-patterns.** Replacing class checks with untruthful structural predicates everywhere; `as Date`/`as HTMLElement`; weakening input types to `any`; disabling the rule globally because Date support is inconvenient.

## 4. Genuine conflicts, interactions, and narrow exceptions

1. **React async handlers versus `no-misused-promises` — real friction, but preferably fixed in code.** The rule is conservative: even an `async` handler whose body catches every rejection is still contextually a promise-returning function passed to a void-returning React prop. Cloudflare's README lines 107-110 therefore says React projects may set `checksVoidReturn: { attributes: false }` in a JSX override and catch rejections in the handler. This is a sanctioned exception, not a requirement. Because this repository is a component registry whose examples are copied by consumers, the preferred final state is full enforcement and synchronous wrappers with explicit rejection handling. Use the override only if maintainers intentionally choose idiomatic async JSX handlers as a project style.
2. **`no-instanceof` versus normal DOM/Date narrowing — intentional design friction.** It blocks the most obvious fixes to some unsafe DOM assertions and Date unions. In the current baseline, identity comparison, React `currentTarget`, carefully validated shared DOM predicates, the internal-slot `Date` predicate shown above, or narrower domain contracts cover the observed cases, so no repository suppression is currently justified. If a future third-party/class boundary truly has no structural or brand-check alternative, use one line suppression with a concrete reason rather than weakening the rule.
3. **Empty catch blocks in browser storage/clipboard code — not a true rule conflict.** `no-empty` already permits explanatory comments. Keep `allowEmptyCatch` at the default `false` unless maintainers deliberately want silent catches as a style; that would weaken the rule substantially and is not recommended here.
4. **`eqeqeq` interaction when fixing non-null assertions.** nkzw's `eqeqeq` options ignore loose null checks, but Cloudflare replaces the rule configuration with the strict default so `null` checks are covered. Cloudflare documents `value === null || value === undefined`. Do not “fix” `!` with `== null` in this repository.
5. **Quality rules are layered, not contradictory.** `no-unsafe-type-assertion` forbids direct narrowing; `quality/no-chained-type-assertions` blocks the common `as unknown as T` workaround; `quality/no-known-value-widening` and `quality/no-widen-then-assert` block the indirect widen-then-cast workaround. This is intentional defense-in-depth. The only correct migration path is preserving inference or validating/parsing at boundaries.
6. **`quality/no-array-filter-map` and `unicorn/prefer-array-flat-map` are complementary.** The unicorn rule targets `map().flat()`; the quality rule targets adjacent filter/map passes. Neither forces the index-unsafe use of `flatMap`; preserve callback semantics first.
7. **`oxc/no-accumulating-spread` and `quality/no-reduce-accumulator-copy` are complementary.** The former catches spread copies; the latter catches non-spread copies such as `Object.assign`, `Array.from`, and array copy methods in reducers. Keep both.
8. **`@nkzw/require-use-effect-arguments` and `react/exhaustive-deps` are complementary.** The first requires an explicit second argument; the second analyzes dependencies when an array exists. Do not treat explicit `undefined` as a routine escape hatch.
9. **TypeScript plugin aliases are not a semantic conflict but are a maintenance hazard.** Oxlint treats `typescript` as including `@typescript-eslint`. Use `typescript/...` in project config for consistency with Oxlint docs and type declarations; do not duplicate both spellings for the same rule.
10. **Inherited test-file exceptions are already narrow.** Cloudflare disables `typescript/no-non-null-assertion`, `no-unsafe-argument`, `no-unsafe-assignment`, `no-unsafe-member-access`, `no-explicit-any`, `only-throw-error`, and `unbound-method` only for TypeScript test/spec/integration/e2e files and `__tests__` (`/node_modules/@cloudflare/oxlint-config/index.js` lines 27-38). Keep this inherited scope; do not widen it to all registry/demo files.
11. **JavaScript unsafe-rule exceptions are intentional.** Cloudflare disables the five `typescript/no-unsafe-*` rules for JS/JSX/MJS/CJS because TypeScript type information is not reliable there (`index.js` lines 39-48). This is not evidence for disabling them in TS/TSX.
12. **No upstream issue evidence currently justifies a repository-wide exception.** All three relevant preset/plugin issue trackers had zero open issues when checked. tsrs remains evolving, but that is a reason to keep compiler validation and update tooling, not a reason to keep rules off.

## 5. Recommended final configuration shape

The final state should have **one canonical root config** and no temporary `off` entries for the 18 rules covered here. If `oxlint.strict.config.ts` is only a migration artifact, fold its content into `oxlint.config.ts` and remove the duplicate after validation. If the team intentionally keeps two configs, ensure both are included in the TypeScript project or explicitly excluded, and document which one CI uses. Do not let them drift.

Recommended shape:

```ts
import cloudflare from "@cloudflare/oxlint-config";
import { defineConfig } from "oxlint";

export default defineConfig({
  extends: [cloudflare],
  env: cloudflare.env,
  ignorePatterns: [
    ...cloudflare.ignorePatterns,
    "build/**",
    "coverage/**",
    "public/r/**",
    "registry.json",
    "dist/**",
    "dist-server/**",
    "out/**",
    ".next/**",
    ".wrangler/**",
    ".swarm/**",
  ],
  overrides: [
    {
      // CLI/build/dev-server logging is intentional here; do not widen this scope.
      files: ["scripts/**", "vite.config.ts"],
      rules: {
        "no-console": "off",
      },
    },
    {
      // Browser boot error reporting only. If more logging is added, prefer a
      // one-line, justified suppression instead of expanding the file scope.
      files: ["src/entry-client.tsx"],
      rules: {
        "no-console": "off",
      },
    },
    {
      files: ["registry/action-button/action-button.tsx"],
      rules: {
        "react/button-has-type": "off",
      },
    },

    // OPTIONAL, only after an explicit maintainer decision. Prefer omitting
    // this override and fixing handlers so promises are never returned to
    // void-typed JSX attributes.
    //
    // {
    //   files: ["**/*.{jsx,tsx}"],
    //   rules: {
    //     "typescript/no-misused-promises": [
    //       "error",
    //       {
    //         checksVoidReturn: {
    //           arguments: true,
    //           attributes: false,
    //           inheritedMethods: true,
    //           properties: true,
    //           returns: true,
    //           variables: true,
    //         },
    //       },
    //     ],
    //   },
    // },
  ],
  rules: {
    // No temporary-off entries for the rules covered in this document.

    // Existing project-specific policy can remain, reviewed separately:
    "import/no-anonymous-default-export": "warn",
    "jsx-a11y/alt-text": [
      "warn",
      {
        elements: ["img"],
        img: ["Image"],
      },
    ],
    "jsx-a11y/aria-props": "warn",
    "jsx-a11y/aria-proptypes": "warn",
    "jsx-a11y/aria-unsupported-elements": "warn",
    "jsx-a11y/role-has-required-aria-props": "warn",
    "jsx-a11y/role-supports-aria-props": "warn",
    "react/jsx-no-target-blank": "off",
    "react/no-unknown-property": "off",
    "typescript/no-namespace": "error",
    "typescript/no-this-alias": "error",
  },
});
```

Notes on this shape:

- Oxlint already filters directory discovery through `.gitignore`, but hidden directories are not ignored merely because they are hidden, and Oxlint's official guide strongly recommends centralizing generated-output ignores in `ignorePatterns`. That is why the sample explicitly includes stale/future output directories such as `out`, `.next`, `.wrangler`, and `coverage` in addition to the project's current ignores.
- Cloudflare deliberately deletes nkzw's application-entrypoint `no-console` exemptions (`/node_modules/@cloudflare/oxlint-config/index.js` lines 17-20), so intentional CLI/build/boot logging needs explicit narrow overrides. Do not replace those overrides with a global `no-console: off` or a broad `src/**` exemption.
- Do not duplicate `options.typeAware` or `reportUnusedDisableDirectives` unless the project intentionally wants explicit documentation. They are inherited from nkzw/Cloudflare. If they are duplicated, keep them only in the root config because type-aware options are root-only.
- Do not set `options.typeCheck: true` while `bun run typecheck` remains a separate CI gate. If the project later chooses lint-integrated typechecking, remember Oxlint reports type errors only for files Oxlint lints; whole-project coverage still requires a separate compiler run when ignore patterns differ.
- The preferred React choice is **no `checksVoidReturn` override**. If used, scope it to JSX/TSX and disable only `attributes`, never the whole `checksVoidReturn` check. Spell the other five sub-options as `true` so future readers do not have to know the defaults. nkzw originally sets `checksVoidReturn: false`; Cloudflare deliberately re-enables the rule with default strictness. The override above was validated in a throwaway `/tmp` probe: it suppresses JSX-attribute reports while still reporting promise-returning callbacks passed as ordinary function arguments.
- The `react/button-has-type` exception should be revisited separately. The component already defaults `type = "button"` before spreading props, so the override may be unnecessary or may reflect an implementation limitation; it is outside this research question but should not be treated as precedent for new broad exceptions.
- Warnings are inconsistent with nkzw's “error, never warn” philosophy (nkzw README lines 74-80). That is existing project policy rather than part of the temporary migration, but a final strict pass should either promote intentional warnings to errors, fix them, or explicitly document why they remain warnings.

## 6. Recommended enablement order

Use one commit per rule or per tightly coupled family, as Cloudflare's migration skill requires. A low-risk order is:

1. `eslint/no-empty` — mostly comments/fallback behavior; low type risk.
2. `unicorn/consistent-function-scoping` — mechanical hoisting, but verify render behavior.
3. `@nkzw/require-use-effect-arguments` — only one baseline class; dependency semantics need review.
4. `@nkzw/no-instanceof` — small count but requires API decisions around Date/domains.
5. `oxc/no-accumulating-spread` — very small count; verify reducer return behavior carefully.
6. `quality/no-array-filter-map` — mechanical in many places, but check index semantics.
7. `quality/no-known-value-widening` — repetitive keyboard/maps migration; introduce the own-key helper first if needed.
8. `quality/no-unsafe-dictionary-type` — requires domain type design for tool/SEO payloads.
9. `quality/no-chained-type-assertions` and `quality/no-unknown-returns` — small counts but tied to boundary design.
10. `typescript/no-floating-promises` and `typescript/no-misused-promises` — fix as a pair because promise handling overlaps.
11. `typescript/no-non-null-assertion` — many mechanical changes but important behavioral differences around falsy values.
12. `typescript/no-unsafe-member-access`, `no-unsafe-call`, `no-unsafe-return`, and `no-unsafe-assignment` — fix the shared `any` boundaries together where practical.
13. `typescript/no-unsafe-type-assertion` last — it depends on the validators, domain types, DOM helpers, and module contracts created in earlier steps.

For every commit: remove only that rule's temporary `off`, run lint, fix findings, run `bun run typecheck`, run relevant tests/builds, and inspect the diff for behavior changes. Because `reportUnusedDisableDirectives` is an error, remove stale inline suppressions in the same commit.

## 7. Additional high-value nkzw/quality rules

There are no additional `quality/*` or `@nkzw/*` rules beyond those already in the installed preset:

- The quality plugin exports exactly 12 rules in `/node_modules/@nkzw/oxlint-config/quality/index.js` lines 15-30, and nkzw enables all 12 in `/node_modules/@nkzw/oxlint-config/index.js` lines 238-249.
- The `@nkzw` plugin exports exactly the two custom rules already enabled by the preset in `/node_modules/@nkzw/eslint-plugin/index.js`.

Therefore there is nothing extra to enable in those namespaces. The correct action is to preserve the already-enabled high-value rules and avoid accidentally turning them off while fixing the temporary set:

- `quality/no-conditional-empty-object-spread` — discourages hiding property omission behind conditional empty-object spreads.
- `quality/no-object-parameters` — forbids broad `object` function inputs.
- `quality/no-reduce-accumulator-copy` — complements `oxc/no-accumulating-spread` for non-spread accumulator copies.
- `quality/no-reflect-apply` and `quality/no-reflect-get` — require typed ordinary calls/property access instead of reflective escape hatches.
- `quality/no-unknown-type-aliases` — prevents aliases that merely conceal `unknown`.
- `quality/no-widen-then-assert` — catches the indirect workaround of widening a known local value and later asserting it narrower.

The optional `/with-sorting` nkzw preset exists, but it requires `eslint-plugin-perfectionist` and is a style/ordering choice rather than a correctness or type-safety improvement. It is not necessary for this migration.

## 8. Bottom line

All 18 temporary-disabled rules are suitable for eventual enablement in this repository. None requires a repository-wide permanent `off` based on current primary-source evidence. The only sanctioned narrow configuration exception worth considering is `checksVoidReturn.attributes: false` for TSX, and even that should be omitted if the team is willing to model correct promise handling in event handlers. The main work is not rule suppression; it is introducing boundary validators, finite-key lookup helpers, domain payload types, promise rejection handling, and narrower time/DOM input contracts. Those changes will make the registry examples safer for downstream consumers as well as satisfying the linter.

STATUS: PASS
