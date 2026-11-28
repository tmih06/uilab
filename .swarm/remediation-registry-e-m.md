# Registry E-M strict-lint remediation

STATUS: PASS

## Verification commands and outcomes

Primary (exact assigned command):

```
xargs -a .swarm/registry-e-m.files.txt ./node_modules/.bin/oxlint --config oxlint.strict.config.ts
→ Found 0 warnings and 0 errors. (17 files, 238 rules)
```

Extended slice sweep (all 67 files in every registry/e*–m* component directory, including
the ones that never had baseline diagnostics):

```
find registry/{empty-state..motion-tokens} -name '*.ts*' | xargs oxlint --config oxlint.strict.config.ts
→ Found 0 warnings and 0 errors. (67 files)
```

Secondary checks:

- `tsc --noEmit` (full project): 0 errors in any slice file (verified with a deliberate-error
  probe that tsc does recompile the edited files; transient errors seen only in other workers'
  in-progress slices, e.g. registry/slot-picker, never in e-m files).
- `bun test`: 53 pass, 0 fail.
- `oxlint --config oxlint.config.ts` (lenient project config) on the 17 files: 0 errors.
- `oxfmt` equivalence check on copies with the repo's `.oxfmtrc.json`: no diffs — all edits
  match the project formatter output (the one initial deviation, the `isKeyOf` signature
  exceeding the 90-char print width, was manually reformatted).
- Runtime smoke test (temporary file, since removed): server-rendered `KeyCombo`,
  `JsonViewer`, `FormCard` successfully; `formatKeys` output verified correct for
  mac/non-mac/unknown-key combinations (`["⌘","⇧","K"]`, `["Ctrl","Shift","K"]`,
  `["Ctrl","FOO","↵"]`).

## Baseline diagnostics: 44 fixed, 0 remaining

## Files edited (exactly the 17 baseline files, nothing outside the slice)

1. `registry/key-hint/key-hint.tsx` (4× quality/no-known-value-widening)
2. `registry/eval-results/eval-results.tsx` (no-non-null-assertion, widening)
3. `registry/eval-race/eval-race.tsx` (no-non-null-assertion, widening)
4. `registry/form-card/form-card.tsx` (no-misused-promises)
5. `registry/handoff-inbox/handoff-inbox.tsx` (no-unsafe-type-assertion)
6. `registry/handoff-inbox/demo.tsx` (no-unsafe-type-assertion)
7. `registry/hex-density/hex-density.tsx` (2× no-non-null-assertion, widening)
8. `registry/inbox-cleanup/inbox-cleanup.tsx` (no-non-null-assertion, widening)
9. `registry/inbox-cleanup/demo.tsx` (2× no-array-filter-map)
10. `registry/iso-bars/iso-bars.tsx` (widening)
11. `registry/json-viewer/json-viewer.tsx` (no-empty, widening, 2× no-misused-promises,
    no-unsafe-type-assertion, 2× no-floating-promises)
12. `registry/match-field/match-field.tsx` (widening)
13. `registry/message-branches/message-branches.tsx` (consistent-function-scoping)
14. `registry/message-log/message-log.tsx` (10 diagnostics)
15. `registry/message-log/demo.tsx` (no-non-null-assertion)
16. `registry/mirror-strips/mirror-strips.tsx` (widening)
17. `registry/model-picker/model-picker.tsx` (require-use-effect-arguments,
    no-array-filter-map, 2× no-unsafe-type-assertion)

## Fix patterns applied (root causes, no suppressions anywhere)

- **Open-dictionary widening** (`const keys: Record<string, T> = {...}`): dropped the
  annotation in favor of narrow inference validated with `satisfies Record<string, T>`.
  Lookups now go through a small module-local type guard instead of raw string indexing:
  `function isKeyOf<T extends object>(key, dict): key is Extract<keyof T, string>` implemented
  with `Object.hasOwn` (own-property semantics, so the type predicate is actually sound —
  `in` would admit prototype-chain keys whose values violate the predicate).
- **eval-results**: the filter lookup was made total by construction — match functions keyed
  in a `satisfies Record<EvalFilter, …>` object (statically exhaustiveness-checked) plus a
  `as const` order array for the segmented control; `filters.find(...)!.match` became a direct
  total record lookup.
- **eval-race**: the rtl-dependent computed-key dictionary (`[rtl ? "ArrowLeft" : "ArrowRight"]`)
  was rewritten with static keys and rtl-swapped values (`ArrowRight: rtl ? backward : forward`),
  which is provably identical and keeps inference narrow.
- **Non-null assertions**: removed via null-safe control flow (`if (x === undefined) return`
  guards in genuinely unreachable-but-unprovable spots), `currentTarget` instead of ref
  assertions where the handler lives on the same element (inbox-cleanup svg, message-log chart
  div — verified bindings), restructuring message-log/demo's `CLOCK.at(-1)!` so the final
  timestamp constant is defined first and referenced inside the array, and a guard-return
  inside eval-race's render loop (`rankRacers` provably covers every racer).
- **instanceof ban** (`ms()` in message-log): `Time` is `Date | string | number` and `Date` is
  the only object type in the union, so `typeof` discriminates it exactly — no guard needed.
- **Unsafe DOM assertions** (`as Node`, `as HTMLElement`, `as HTMLElement | null`): structural
  type guards (`"nodeType" in value`, `"offsetTop" in value`, `"closest" in value`). These are
  more correct than `instanceof` across realms. handoff-inbox's `activeElement` check uses the
  guard + `indexOf` (kept `indexOf` because unicorn/prefer-array-index-of rejects the
  `findIndex(===)` alternative).
- **dataset assertion** (message-log brush handle): `dataset.brush as "move"|"start"|"end"`
  replaced with explicit validation (`brush === "move" || …`). Verified `data-brush` is only
  ever assigned those three values in the component, and downstream comparisons treat any
  other mode exactly like `"new"`, so validation is behavior-identical for every input.
- **no-empty catch blocks**: empty clipboard catch blocks now carry a comment explaining the
  intentional ignore (clipboard access can be denied; the copy affordance confirms anyway).
- **no-misused-promises / no-floating-promises**: fire-and-forget clipboard/submit calls are
  explicitly discarded with the `void` operator (`void copy(…)`, `void write(…)`,
  `onSubmit={(e) => void submit(e)}`). The discarded promises cannot reject in practice:
  every async body wraps its only await in try/catch.
- **unicorn/consistent-function-scoping**: capture-free helpers hoisted to module scope
  (`fromKeys` in message-branches, `clamp` and `write` in message-log, `localPoint` in
  inbox-cleanup — the last one surfaced only after the ref assertion was removed, because the
  assertion had been its sole capture).
- **useEffect without dependency array** (model-picker outside-press listener): the close path
  only touches stable setters/refs, so it was inlined and the effect now declares
  `[open, setOpen]`. `setOpen` comes from the component-local `useControllable`, which returns
  a fresh setter each render, so the effect re-registers per render — exactly the cadence the
  original dep-less effect had. react-hooks/exhaustive-deps passes.
- **filter+map chains**: rewritten as single-pass `flatMap` (inbox-cleanup demo ×2,
  model-picker capability badges). flatMap (ES2019) chosen over iterator helpers since nothing
  in the repo uses iterator helpers yet; element order and content are identical.

## Remaining provable issues

None. Zero diagnostics on the primary command, zero type errors, zero test failures, zero
format deviations.

## Behavior risks / follow-ups (all degenerate-input-only, noted for reviewers)

- Dictionary lookups now use own-property semantics (`Object.hasOwn`) instead of prototype-
  chain lookup. Realistically unreachable difference: keyboard `event.key` values are never
  prototype-chain names; the only user-controlled-text path is key-hint's combo parser, where
  a combo literally containing "constructor" previously rendered prototype junk and now
  correctly falls through to uppercased text (a bug fix, strictly speaking).
- message-log `ms()`: cross-realm `Date` objects (failed `instanceof` before, re-parsed through
  the string fallback) now correctly take the `getTime()` path — same result for same-realm
  input, more correct for cross-realm.
- json-viewer/model-picker/form-card async handlers: runtime behavior identical; the `void`
  operator only makes the pre-existing fire-and-forget semantics explicit. If a consumer's
  `onCopy` callback throws synchronously the rejection remains unhandled, exactly as before.
- No lint suppressions of any kind were added; no dependencies, no config files, no files
  outside the slice were touched; no commits made; the temporary SSR smoke-test file inside
  `registry/key-hint/` was deleted after use.
