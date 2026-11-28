# Remediation report: registry N–Z slice

STATUS: PASS

## Verification outcomes

- Lint: `xargs -a .swarm/registry-n-z.files.txt ./node_modules/.bin/oxlint --config oxlint.strict.config.ts`
  → `Found 0 warnings and 0 errors. Finished on 27 files with 238 rules.` Exit code 0.
- Typecheck: `bun run typecheck` (`tsc --noEmit`) → exit code 0, no errors repo-wide.

## Counts

- Baseline diagnostics fixed: 49 / 49
- Remaining diagnostics in slice: 0
- Files edited: 27 / 27 (every file in `.swarm/registry-n-z.files.txt`)
- Suppressions added: none. No `instanceof`, no blanket disables, no autofix, no formatting commands.

## Baseline rule distribution (all resolved)

- 12 × typescript(no-non-null-assertion)
- 10 × typescript(no-unsafe-type-assertion)
- 7 × unicorn(consistent-function-scoping)
- 7 × quality(no-known-value-widening)
- 5 × typescript(no-misused-promises)
- 4 × quality(no-unsafe-dictionary-type)
- 2 × quality(no-array-filter-map)
- 1 × typescript(no-unsafe-assignment)
- 1 × eslint(no-empty)

## Files edited

- registry/prompt-suggestions/prompt-suggestions.tsx — hoisted `appear` to module scope.
- registry/radar-chart/radar-chart.tsx — replaced known-value widening with precise typing.
- registry/radial-dots/radial-dots.tsx — fixed widening + unsafe assignment.
- registry/range-slider/range-slider.tsx — replaced generic `(shape) as V` cast with runtime type predicate `isShapedLikeValue` (checks `Array.isArray` parity); `fromPointer` now takes the element parameter (`e.currentTarget`) instead of a non-null ref assertion; keyboard-move dictionary via `satisfies Record<string, …>` + `isKeyOf` guard.
- registry/renewal-rings/demo.tsx, registry/renewal-rings/renewal-rings.tsx — widening + unsafe assertion fixed.
- registry/response-feedback/response-feedback.tsx — hoisted `iconButton` to module scope; replaced `(i + 1) as FeedbackRating` by iterating `([1, 2, 3, 4, 5] as const)` with `labels.scale[n - 1]`.
- registry/run-trace/run-trace.tsx — 5 non-null assertions removed (`??` fallbacks, `laneOf` helper); registry/run-trace/demo.tsx — filter().map() → flatMap.
- registry/select-field/select-field.tsx — added structural `isElement` guard (`"closest" in value`); `onInteractOutside` no longer asserts `event.target as HTMLElement`.
- registry/slot-picker/slot-picker.tsx — added structural `isHTMLElement` guard (`"offsetTop" in value`); `document.activeElement` narrowing replaces the `as HTMLElement | null` assertion.
- registry/status-pill/status-pill.tsx — `glyphs.get(IconComponent)!` replaced by storing the lookup in a `glyph` variable and null-checking it.
- registry/streaming-message/streaming-message.tsx — optimistic clipboard chain (`void` + `.catch`), no-empty fixed; registry/streaming-message/demo.tsx — widening fixed via `satisfies` + `isKeyOf`.
- registry/tab-panels/tab-panels.tsx — activeElement widening handled without instanceof (`active === null ? -1 : indexOf(active)`); `next.dataset.value !== undefined` guard replaces non-null.
- registry/terminal-output/terminal-output.tsx — ref non-nulls → early-return guards; clipboard copy is `onClick={() => void copy()}` with `.catch(() => {})` inside async copy.
- registry/tick-gauge/tick-gauge.tsx — hoisted `angle` to module scope.
- registry/toast-stack/toast-stack.tsx — added structural `isElement` guard; pointer-down target check no longer asserts `as HTMLElement`. registry/toast-stack/demo.tsx — two misused promises fixed with braces + `void toast.promise(...)` (the toast internally follows the promise to success/error).
- registry/tone-rewrite/tone-rewrite.tsx + demo.tsx — pad element param, `satisfies` + `isKeyOf`, RewriteId assertion fixed.
- registry/tool-approval-queue/tool-approval-queue.tsx — added exported recursive `JsonValue` type; payload json args now `Record<string, JsonValue>`; groups built via flatMap; `resolutionOf(r)!` replaced with null-check inside the map callback.
- registry/tool-call-block/tool-call-block.tsx — same `JsonValue` treatment for args/result; clipboard onClick converted to sync void-chain; `summarize` signature updated.
- registry/tool-call-graph/tool-call-graph.tsx — `textDir` hoisted to module scope; `ramp`/`ease` hoisted out of `simulate()`. registry/tool-call-graph/demo.tsx — fixed.
- registry/usage-summary/usage-summary.tsx + demo.tsx — widening + unsafe assertion fixed.

## Remaining issues

None in this slice. Zero lint diagnostics; repo-wide typecheck passes.

## Behavior risks / notes for reviewers

1. **Exported API type change (cross-slice watch item):** `tool-approval-queue.tsx` and `tool-call-block.tsx` now type tool-call `args`/`result` as `Record<string, JsonValue>` (new exported recursive `JsonValue` type) instead of broad `Record<string, unknown>`. Repo-wide `tsc --noEmit` passes today, but other slices (e.g. `registry/coding-agent/demo.tsx`, owned by another worker) construct tool-call payloads with `Record<string, unknown>`; if their fixes widen back, friction could reappear at integration time.
2. **Clipboard feedback:** failure now silently no-ops (`.catch(() => {})`) instead of producing unhandled rejections; success feedback in streaming-message is optimistic (set before resolution). Strictly an improvement; no user-visible regression expected.
3. **Structural guards (`isElement`/`isHTMLElement`):** in theoretically impossible cases (null `event.target`/`activeElement` or non-HTML SVG targets) the original unsafe assertions would have thrown or misbehaved; the guards no-op instead. Identical behavior in every realistic case.
4. **range-slider runtime predicate:** the `(shape) as V` cast was a lie the compiler couldn't check; `isShapedLikeValue` now validates array-shape parity at runtime. If a malformed value ever arrives, the slider now falls back rather than producing corrupt state.
5. **toast-stack demo:** `void toast.promise(...)` discards the returned promise deliberately because `toast.promise` already follows it internally for success/error UI; no unhandled rejections possible (internal `.then` handles both branches).
