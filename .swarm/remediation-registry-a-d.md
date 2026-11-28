# Remediation report: registry A–D slice

STATUS: PASS

## Verification

- `xargs -a .swarm/registry-a-d.files.txt ./node_modules/.bin/oxlint --config oxlint.strict.config.ts`
  → **Found 0 warnings and 0 errors** (32 files, 238 rules). Baseline was 59 errors.
- Extended check across every file in the a–d component directories (32 baseline files + all siblings):
  `./node_modules/.bin/oxlint --config oxlint.strict.config.ts registry/action-button ... registry/drop-zone`
  → **0 warnings and 0 errors** on 96 files.
- `bun run typecheck` (`tsc --noEmit`) → exit 0, clean repo-wide.
- `bun test` → 53 pass / 0 fail.

## Diagnostics: 59 fixed / 0 remaining

Baseline breakdown (all resolved): 18 no-unsafe-type-assertion, 11 no-known-value-widening,
11 no-non-null-assertion, 4 consistent-function-scoping, 3 no-array-filter-map, 3 no-empty,
3 no-misused-promises, 2 no-instanceof, 2 no-accumulating-spread, 1 no-chained-type-assertions,
1 no-unsafe-dictionary-type.

## Files edited (all inside registry/[a-d]*, nothing outside the slice)

- registry/action-menu/action-menu.tsx — replaced the `as unknown as Parts` chain with a
  `Pick<typeof DropdownMenu, …>` of only the consumed parts; `ContextPrimitive` is structurally
  assignable to it, so `contextParts` is now a plain typed assignment (verified with tsc first).
- registry/agent-composer/demo.tsx — `files.find(...)!` → early-return guard.
- registry/agent-console/demo.tsx — filter+map chain → single `flatMap` (no index usage, order preserved).
- registry/agent-question/agent-question.tsx — grid ref guarded once up front; `activeElement`
  membership tested via a _widening_ `(cards as ReadonlyArray<Element>).indexOf(...)` reference
  comparison instead of a narrowing assertion.
- registry/agent-question/demo.tsx — `Object.keys(icons) as …` → `.filter((id): id is keyof … => id in icons)`
  type-guard validation before mapping.
- registry/ai-chat/ai-chat.tsx — pure `row` helper hoisted to module scope (`historyRow`).
- registry/artifact-panel/artifact-panel.tsx — empty catch documented; async `copy` invoked as
  `void copy()` inside a sync arrow so no promise is passed where void is expected. Clipboard
  failures remain swallowed inside `copy` exactly as before.
- registry/attachment-preview/attachment-preview.tsx — focus-restore element validated with a
  structural `"focus" in el` type guard (`Element & Pick<HTMLOrSVGElement, "focus">`) instead of
  asserting `HTMLElement`.
- registry/blast-radius/blast-radius.tsx — (a) layout entries now carry a `parent` entry reference
  built during the walk; node/parent coordinates are recomputed through the pure `polar(turn, depth)`
  function instead of unchecked `Map.get()!` lookups — behaviorally identical because positions are
  pure in turn/depth and parent-null ⟺ depth 1; (b) `nodeR` hoisted to module scope; (c) keymap
  `Record<string, number>` → `Map` + `.get()` validation.
- registry/blast-radius/demo.tsx — `kinds`/`toolKinds` annotations replaced with `satisfies`.
- registry/booking-assistant/demo.tsx — (a) focus icons via `in`-validated type guard; (b) slot
  specs typed as labeled tuples (`SlotSpec`) so no per-element assertions; (c) filter+map → single-pass
  `reduce` whose `acc.length` exactly reproduces the _filtered_ map index used in `at(10 + i * 3)`;
  (d) diet lookup via `dietLabel()` helper using an honestly-typed `Partial<Record<string, string>>`
  read model — same fallback semantics for unknown/boolean values.
- registry/chart-card/chart-card.tsx — `find(...)!` → `?? 10 * mag` fallback that provably equals the
  last candidate (same result even for NaN input); keymap → `Map`.
- registry/chart-card/demo.tsx — variant validation via `isChartType` type guard (`key in datasets`,
  datasets is total over ChartType).
- registry/choice-controls/choice-controls.tsx — `instanceof HTMLButtonElement` removed; membership
  by widening reference comparison (non-buttons can never be among radio buttons, so identical results).
- registry/clause-playbook/clause-playbook.tsx — pointer handlers use `e.currentTarget` (the handlers
  sit on the measured track element itself and pointer capture keeps them there) instead of
  `track.current!`; keymap → `Map`.
- registry/code-block/code-block.tsx — `keywords` annotation → `satisfies`; empty catch documented;
  copy click wrapped with `void copy()`.
- registry/coding-agent/coding-agent.tsx — `v as WorkTab` → `isWorkTab` validation guard.
- registry/coding-agent/demo.tsx — (a) `call()` args typed with the owner contract
  `Record<string, JsonValue>` instead of `unknown` values; (b) `finished` built per-locale
  (`en`/`he`/`ar` keys, self-checking because `copy` is total over `DemoLocale`) instead of
  `Object.fromEntries(...) as Record<DemoLocale, State>`; (c) pure `at` hoisted to module scope.
- registry/context-window-meter/demo.tsx — segment translation validated with `isSegment` guard;
  unknown ids spread `undefined` exactly as the old lookup did.
- registry/conversation-list/conversation-list.tsx — map+filter group building → single `flatMap`
  (empty groups dropped in-pass); row membership via widening reference comparison.
- registry/data-answer/demo.tsx — account rows typed as labeled tuples (`AccountSpec`); the mapped
  object literal now satisfies `Account` with no assertion.
- registry/data-table/data-table.tsx — empty catch documented; `copyCsv` click wrapped with `void copyCsv()`.
- registry/data-table/demo.tsx — health pill lookups validated with `isHealth` guard (`key in tone`);
  invalid values fall back to neutral/raw string exactly as before.
- registry/date-field/date-field.tsx — `moves` dictionary → `Map<string, () => Date>` + `.get()`.
- registry/delivery-heatmap/delivery-heatmap.tsx — `moves` → `Map<string, [number, number]>`.
- registry/delivery-heatmap/demo.tsx — `INCIDENTS` restructured from a sparsely-populated nested
  dictionary (which needed an open `Record` type) into a sparse array of incident records with a
  `.find()` lookup — the honest shape of the data; same results.
- registry/deploy-timeline/deploy-timeline.tsx — (a) `instanceof Date` eliminated by checking
  `number`/`string` first so the `Date` branch needs no runtime test (identical for all well-typed
  inputs); (b)(c) both `reduce` accumulating spreads → mutating `out.push(...)` on the fresh accumulator.
- registry/diverging-bars/diverging-bars.tsx — keymap → `Map`.
- registry/diverging-bars/demo.tsx — pure `percent` hoisted to module scope.
- registry/dot-histogram/dot-histogram.tsx — keymap → `Map`; both `active!` removed by narrowing
  with `active !== null &&` in the JSX condition chain (the conjunct is behavior-preserving because
  `activeBin` is null exactly when `active` is).
- registry/drop-zone/drop-zone.tsx — `split("/").pop()!` → `slice(lastIndexOf("/") + 1)`, provably
  identical for every input including no-slash and trailing-slash cases.
- registry/drop-zone/demo.tsx — same split-pop fix hoisted into a shared `typeName` helper used by
  both locale overrides; `simulateDrop` parameter widened to `Element | null` (`dispatchEvent` is on
  every Element), eliminating the assertion at the call site entirely.

## Techniques used (no disables anywhere)

Type guards backed by real runtime validation (`in` membership on total records), `satisfies`,
labeled tuple types for heterogeneous array literals, `Map.get()` for key-lookup control flow,
widening-only assertions (`ReadonlyArray<Element>`) for reference-equality membership tests,
single-pass `flatMap`/`reduce` with exact index-semantics preservation, hoisting pure helpers to
module scope, and `void promise()` inside sync arrows for fire-and-forget click handlers.
**Zero eslint/oxlint suppression comments were added.**

## Behavior risks / notes

- The keyboard-handler `Map` conversions drop a latent prototype-chain edge case (a key literally
  named `"constructor"`/`"valueOf"` used to hit `Object.prototype` members through `in`/index on
  plain objects). No real key produces those values; the Map behavior is the correct one.
- `deploy-timeline`'s `ms()` now throws (instead of coercing) only for inputs outside its declared
  `Date | string | number` contract — unreachable for typed callers.
- `attachment-preview`: an active element lacking a `focus` method is no longer stored for focus
  restore (previously it would have thrown when restored). In practice `activeElement` is always an
  HTML/SVG element; this is strictly more robust.
- Async copy handlers: rejection behavior is unchanged from the original (clipboard failures are
  caught internally; a throwing user `onCopy` callback surfaces as a rejection exactly as before).
- Follow-up for other slices/infra: several registry files share the same keymap/assertion patterns
  (e.g. e–z components); the techniques above transfer directly.
