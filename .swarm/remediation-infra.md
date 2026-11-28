PASS

# Infrastructure slice strict-lint remediation

## Verification

- `xargs -a .swarm/infra.files.txt ./node_modules/.bin/oxlint --config oxlint.strict.config.ts`
  → **Found 0 warnings and 0 errors on 22 files** (was 54 errors at baseline). Run repeatedly during the work and as the final check.
- Whole-slice sweep (catches regressions in in-slice consumers of changed modules):
  `./node_modules/.bin/oxlint --config oxlint.strict.config.ts components lib scripts src vite.config.ts`
  → **0 warnings, 0 errors on 142 files.**
- `bun run typecheck` → the only error is `registry/message-log/message-log.tsx(654,15) TS2554`, inside registry/** which is outside this slice and currently being edited by another worker (that file has ~210 uncommitted lines of in-progress changes; the error is in its own local `setWindow` call and does not touch anything I edited). No type errors in any slice file.
- `bun test lib/` → 53 pass, 0 fail (includes the edited `lib/skeleton-variants.test.ts` and `lib/theme-tokens.test.ts`, which exercises the new iterator-helper chain at runtime).
- `./node_modules/.bin/oxfmt --check` on all 22 edited files → all correctly formatted (read-only check; no formatter was run in write mode).
- Smoke test: the new `isEntryServerModule` validation guard from `scripts/prerender.mts` was run against the real `dist-server/entry-server.js` bundle with bun → guard passes, `getStaticRoutes()` returns 99 routes.

## Diagnostics: 54/54 fixed, 0 remaining

All fixes address root causes; no eslint/oxlint disable comments were added anywhere, no `instanceof` was introduced or needed, and no autofix/formatting tools were run.

## Files edited (all 22 baseline files)

### components/docs

- **demo.tsx** — `quality/no-known-value-widening`: the `Record<string, ComponentType<DemoProps>>` annotation became a named owner contract `interface DemoRegistry { [slug: string]: ComponentType<DemoProps> }` — one of the three fixes the rule message sanctions. I first converted the registry to a `Map` but reverted: `demos.get(slug)` inside render trips `react/static-components` (a false positive for registry lookup — it reads any call expression in render as component creation), while index access on the object does not. The interface keeps the exact original runtime semantics; the 88 registry entries are byte-identical (verified in the diff).
- **component-preview.tsx** — `Switch` is now generic (`Value extends string`), so locale/variant changes propagate exact types; removed the `next as DemoLocale` assertion. Hover prefetch uses the new `prefetchSource` (fixes `no-misused-promises`).
- **copy-button.tsx** — async onClick rewritten as a sync handler with `.then(onCopied, onRejected)`; clipboard denial now explicitly leaves the button uncopied instead of producing an unhandled rejection.
- **screen-preview.tsx** — `Pills` is now generic; removed `as Device` / `as Array<Device>` / `as DemoLocale` assertions. Device keys come from `deviceOrder = ["desktop","tablet","mobile"] satisfies Array<Device>` (same order as the previous `Object.keys` insertion order; every element type-checked against `Device`).
- **source-code.tsx** — added exported `prefetchSource` (best-effort hover warm-up with explicit rejection handling) used by both previews; the effect's `loadSource().then` gained a rejection handler (failed fetch keeps the skeleton, no more unhandled rejection).

### components/site

- **error-boundary.tsx** — extracted `type ErrorBoundaryState = { error: Error | null }` used in both the `Component` generic and the `state` annotation (fixes the anonymous-object widening); empty `catch {}` now carries an explanatory comment (the rule's own sanctioned form for intentional empty catches).
- **github-stars.tsx** — `JSON.parse`/`res.json()` payloads are now validated with `in`-narrowing type guards (`parseSavedStars`, `starCount`) instead of `any` member access and a lying `as number`; the effect promise uses `void` since `liveStars` is constructed to never reject; empty catches documented.
- **sidebar-nav.tsx** — stored collapsed-groups JSON is parsed through `parseCollapsed`, which validates `Array.isArray` and filters to strings with a type predicate (fixes unsafe assignment/return); empty catch documented.
- **theme-toggle.tsx** — empty catch documented (storage may be blocked; theme still applies).

### lib

- **catalog.ts** — `getCategory` now throws `Unknown category: <id>` instead of `categories.find(...)!` (the miss is unreachable in practice since ids are `CategoryId`-typed, but the invariant is now explicit).
- **docs/index.ts** — same named-owner-contract fix as demo.tsx: `interface ComponentDocsRegistry`. Consumers (`lib/llms.ts`, `src/server-data.ts`) needed no changes — index access unchanged.
- **github-stars.ts** — `buildStars` rewritten as `fetchStars()` with `unknown`-typed JSON parsing and a `starCount` validator; same memoization and catch-to-null behavior.
- **seo.tsx** — `JsonLd` now takes a recursive `JsonValue` contract instead of `Record<string, unknown>`. Object properties may be `undefined` (accurate: `JSON.stringify` drops them like absent keys) — required because the `@graph` literals in `src/pages/home.tsx`/`component-detail.tsx` infer optional-undefined union members. Both consumers typecheck.
- **skeleton-variants.test.ts** — `module.default as React.ComponentType<...>` became a typed binding assignment (the render assertion below is the actual runtime check; test files already exempt `no-unsafe-assignment`, only the assertion was banned).
- **theme-tokens.ts** — eager `filter().map()` chain converted to lazy iterator helpers `.values().filter().map().toArray()` per the rule's preferred shape. Runtime-safety: `tokensCss` only executes at build/prerender/dev-server time in Node ≥ 22 / Bun (never shipped to browsers); verified working on the repo's Node and via `bun test`.

### scripts

- **prerender.mts** — the `dist-server/entry-server.js` dynamic import is now validated at the boundary: `isEntryServerModule` type guard checks the three exports exist and are functions, then everything downstream is fully typed (`StaticData` data flows into `renderApp` with no `unknown`). The module contract type mirrors the `src/entry-server.tsx` signatures structurally using the real imported `AppRoute`/`StaticData` domain types — note: `typeof`-importing the functions from `entry-server.tsx`/`server-data.ts` was tried first but oxlint's type service degrades those to error types (the re-export chain plus the registry-heavy module graph, which is also currently mid-migration), so structural typing with the genuine domain types is the robust honest contract. All previous `as` assertions and the local duplicate `Route` type are gone; `Route` is now an alias of the real `AppRoute`.

### src

- **entry-client.tsx** — embedded/fetched static data is parsed at the boundary via `isStaticData` (validates object shape + `stars: number | null`, the only field that is always present; nested `installation`/`component` payloads are produced by our own prerender/dev middleware from the typed `StaticData` in the same build, so deep re-validation would duplicate the schema for no trust-boundary benefit — documented in the code comment). Behavior note: corrupt embedded JSON previously threw during `start()` and blanked hydration; it now falls back to the dev fetch/empty data, which is strictly more resilient.
- **entry-server.tsx** — stream chunks validated with an `isBinaryChunk` type guard built on `ArrayBuffer.isView` (no `instanceof`, no assertion); a non-binary chunk now throws an explicit `TypeError` — before, `decoder.decode` would have thrown a TypeError anyway, so failure behavior is equivalent.
- **pages/component-detail.tsx** — `toLink` hoisted to module scope (`unicorn/consistent-function-scoping`); unchanged behavior.
- **routes.tsx** — `AppRoute` is now a precise discriminated union: catalog-backed kinds (`component`/`screen`) always carry `slug: string`, static kinds never do. This eliminates both `route.slug!` assertions with real narrowing. `componentRoute`/`screenRoute`/`componentDescription` now take the already-validated `CatalogEntry` instead of re-looking-up with `getEntry(slug)!` — same behavior, no double lookup.
- **server-data.ts** — `installationData` no longer needs `Object.keys(...) as Array<InstallationCommand>` or the `Object.fromEntries(...) as Record<...>` assertion: highlight promises are keyed by name in a `pending` object (all started before the first await, so parallelism is preserved) and resolved into a literal with exact keys — exhaustiveness enforced structurally against `InstallationStaticData`. The unused `InstallationCommand` import was removed.

### vite.config.ts

- `req.url` is captured into a `const` before the async closure so the non-null narrowing is preserved (drops `req.url!`).
- `server.ssrLoadModule` result is validated with the `isServerDataModule` type guard before `loadStaticData` is called (fixes unsafe assignment/call); a shape mismatch now throws a descriptive error instead of calling `any`.

## Remaining issues in slice

None. 0/54 diagnostics remain; the slice lints clean under the strict config both for the 22 baseline files and for all 142 files in `components/ lib/ scripts/ src/ vite.config.ts`.

## Behavior risks and follow-ups

- **Intentional micro-improvements** (all in failure paths that previously produced unhandled rejections or silent type lies): clipboard-write rejection now silently keeps the uncopied state; source-fetch rejection keeps the skeleton; corrupt embedded static data falls back instead of crashing hydration; corrupt sessionStorage star cache is discarded rather than trusted. None affect happy-path behavior.
- **`react/static-components` interplay**: if anyone refactors the demo/docs registries to `Map` or otherwise looks components up through a call expression in render, that rule fires (false positive for registry patterns). The interface-based registry types avoid it; worth a comment in any future migration guide.
- **Iterator helpers** (`theme-tokens.ts`): require ES2025 runtime. Safe today because `tokensCss` is build-time-only, but if it is ever imported into browser-shipped code the target browsers need iterator-helper support (Baseline 2025+).
- **Registry typecheck error** (`registry/message-log/message-log.tsx(654,15)`): outside this slice, in-progress by another worker; re-run `bun run typecheck` after their slice lands.
- `prefetchSource`/`loadSource` cache rejected promises permanently (pre-existing semantics, unchanged): if `/source/:slug` fails once, the Code tab shows the skeleton until reload. Could be a follow-up improvement (evict failures from the cache), but it is a behavior change and was deliberately not made here.
