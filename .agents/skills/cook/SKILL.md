---
name: cook
description: Design and ship a complete uilab component, or elevate an existing one, so it is visually distinctive inside the uilab system, impressive in motion and detail, interactive, installable, documented, translated, playable, responsive, accessible, and verified. Use when asked to cook, create, edit, polish, or reinvent a component.
---

# Cook a uilab component

A construction skill. It turns a vague component idea or an existing rough component into a finished registry entry that feels intentionally designed rather than generated. The result must be unique in concept and execution while remaining unmistakably uilab: calm, dense, borderless, interactive, and precise.

If invoked with no component or direction, ask only for the missing brief:

> What component should I cook, and what should it help the user understand or do?

Otherwise start immediately. Do not ask for permission to use the existing design system; that is the default.

## Quality bar

A cooked component is not a styled screenshot. It ships with everything a real uilab component needs:

- a useful job, clear data contract, sensible defaults, and honest loading/empty/error behavior;
- composition from registry primitives, recipes, surfaces, ui-sdk behavior, motion tokens, and theme tokens;
- real interaction states: hover, press, focus-visible, selected, current, invalid, open, disabled, loading, empty, and error where meaningful;
- responsive container behavior, touch access to hover-only affordances, keyboard access, RTL support where the layout can support it, and reduced-motion behavior;
- translations through `useLabels` and `useLocale`, with demo copy in every supported demo locale;
- a realistic interactive demo, scoped playground controls that stay synchronized with the component, generated usage that reproduces visible state, docs, catalog metadata, registry registration, and a walkthrough;
- static checks, unit coverage where behavior merits it, browser verification in light and dark at desktop and 360px, keyboard verification, reduced-motion verification, and a played walkthrough.

Unique does not mean alien. Impressive comes from information design, state choreography, exact spacing, meaningful motion, and interaction depth — not arbitrary gradients, novelty for its own sake, one-off tokens, or visual effects that fight the uilab system.

## Read first

Before designing or editing, read:

1. `AGENTS.md` in full. Its rules override neighboring code.
2. The catalog entries and nearby components that solve adjacent jobs.
3. `registry/recipes`, `src/lib/motion-tokens.ts`, `src/lib/theme-tokens.ts`, and the primitives in `src/components/ui/` that this component can reuse.
4. `src/lib/walkthrough/player.ts`, relevant entries in `src/lib/walkthrough/scripts.ts`, and the playground schema/tests when interaction or inspector behavior is non-trivial.
5. For editing: the component's implementation, demo, docs, playground controls, walkthrough, tests, and call sites. Preserve its public API unless the user asked for a breaking redesign.
6. For a visual reference: use `extract-taste` to measure the reference instead of copying from memory or guessing values. Recreate the effect with original content; do not copy names, logos, photographs, illustrations, icons, or text.

## Design pass

Write the component contract before coding. Keep it brief but concrete:

- **Job:** what the user understands or accomplishes faster because this component exists.
- **Hero moment:** the one memorable interaction or visual effect. Examples: a morphing density field, a live causal trace, a spatial diff, a magnetic approval flow. One hero moment only; everything else supports it.
- **Playable proof:** the short sequence a person would use to experience that hero moment. If it cannot be played, the interaction is probably not real enough.
- **Data:** the minimal props needed to render from real product data.
- **Interaction:** what can be clicked, dragged, selected, expanded, filtered, scrubbed, or inspected — and what each action changes.
- **States:** loading, loaded, empty, error, partial/stale data, disabled, focus, reduced motion, and coarse pointer.
- **Shape:** shell/panel/inset layering, width cap, container breakpoints, overflow behavior, and density.
- **Motion:** name meaning, start, path, and end for each animated change. Prefer morphing an existing element over swapping states. Invoke `animate` for non-trivial motion decisions and `animation-performance` when choosing implementation techniques.
- **Accessibility:** role/focus/keyboard expectations. Invoke `accessibility` when interaction semantics are non-trivial.

If the brief is under-specified but the direction is clear, make the product decision and state it in one line. Ask only when two materially different components could result.

## Build rules

### API

- Design the API around data, not markup. A consumer should be able to pass production-shaped data and get a useful result.
- Stateful props use `value`/`defaultValue`/`onValueChange` or `open`/`onOpenChange`.
- Strings are overridable with `labels`; formatting uses `locale`; root styling uses `className` merged with `cn`.
- Do not add options that only exist to make the demo configurable. Add controls for real product variation.
- Avoid boolean prop explosion. Prefer data-driven states or a small `variant`/`mode` union when behavior is mutually exclusive.
- State fills for invalid, open, selected, or current never override or blend away keyboard focus; focus remains visible in every state.

### Implementation

- New components live in `registry/<slug>/` as `<slug>.tsx`, `demo.tsx`, `docs.ts`, and usually `playground.ts`.
- Start implementation files with the exact license lines used by existing registry components. The registry build fails without them.
- Compose from bricks before writing markup: `surface`, `action-button`, `field`, `list-row`, `scroll-area`, `text-field`, `select-field`, `choice-controls`, `segmented-control`, `tab-panels`, `modal-sheet`, `popover-panel`, `action-menu`, `tooltip-hint`, `status-pill`, `progress-bar`, `loading-skeleton`, `loader`, `empty-state`, `text-morph`, and `key-hint`.
- Use `@/lib/recipes` for shared looks. Do not restate recipe class strings locally. Add a shared token or recipe when the look is reusable; do not fork the design system for one component.
- Use `@ui-sdk/react` behavior through existing registry primitives first. For unwrapped behavior, read `node_modules/@ui-sdk/react/docs/llms.txt` and the relevant component docs before writing roles or keyboard handlers.
- Interactive behavior is real: controls mutate visible state, selection is inspectable, keyboard and touch work, and async-looking behavior has honest loading/settled states. Do not fake interactivity with hover-only decoration.
- Anything scrollable uses the shared scrolling recipe. Widths are fluid with a cap; use `min-w-0`; narrow layouts wrap actions, truncate text with room for it, or scroll inside the component rather than pushing the page sideways.
- Components respond to their container. A container variant is inert without a container ancestor, so pair it with the viewport variant when behavior must also hold in uncontainerized site chrome.
- Everything revealed on hover is reachable by touch and keyboard. Do not show a hover-only tool on a coarse pointer when its behavior cannot enable there. Interactive targets are at least 24px even when their visible glyph is smaller.
- An invisible control is inert: opacity-0 or visibility-hidden hit targets take `pointer-events-none` until hover, focus, or touch makes them visible. When responsive CSS hides a visible label, the control still needs an accessible name.
- Respect logical properties (`ps`, `pe`, `start`, `end`) and `dvh`; charts are the only deliberate left-to-right exception.
- Phosphor icons use `fill` by default and `bold` for line glyphs. `strokeWidth` is inert on Phosphor glyphs; choose the weight instead.
- A user-selectable accent or hue derives its foreground from measured contrast; never assume white or black passes AA.
- Entrance is CSS from a resting end state (`starting:`), not server-invisible Motion initial state. Popups grow from their transform origin; sheets slide from their edge.
- Motion uses `@/lib/motion-tokens`; animate transform, translate, scale, and opacity by default. Use `clip-path` only when clipping is the meaning of the change. Never use `transition-all`; name exact properties.
- Keep input responsive while motion runs. Interruptions continue from live visual state. Gate non-MotionConfig-covered paths with `useReducedMotion` or `motion-reduce:`.
- Loops mean work is in progress and must stop when work stops. Ambient motion needs a purpose and a reduced/static mode.
- Prefer CSS to JavaScript animation and measurement. Batch forced measurement to at most once per frame. Frame loops, observers, listeners, timers, and measurement code run only while needed and clean up.
- Keep expensive mounting, chunk loading, and demo startup out of the scroll path: schedule them when visible or idle with `scheduleIdle` from `@/lib/component-utils`.
- During drags and frame-by-frame transitions, write transforms or transient visual data attributes directly to the element instead of re-rendering a heavy subtree every frame; sync React state when the gesture settles.
- `getBoundingClientRect()` includes transforms. When measuring inside a scaled stage, divide out the scale or use offset geometry, and name the coordinate space.
- Serialization of component or playground data is bounded and cycle-aware. Demo data can contain icons and React elements, so never deep-walk or stringify it as plain JSON.
- Generated snippets and copied examples escape interpolated data as code, not text; the copied result must paste and render the same state.

### Visual distinction

Make the component recognizable through a coherent idea:

- use one signature structure, glyph, visualization, spatial metaphor, or transition;
- make the signature reinforce the data or task;
- keep surrounding chrome quiet so the signature can carry the impression;
- tune exact spacing, typography, contrast, radii, and state colors rather than adding more effects;
- avoid arbitrary literal colors except data series, and verify any data-series colors in light and dark.

The component should still feel like it belongs beside `stat-grid`, `model-picker`, `command-palette`, and `surface`. If it would look more at home in a marketing landing page than in a dense AI product interface, pull it back.

### States and content

- Data-backed components cover loading and empty states. If failure or partial data is plausible, represent it honestly.
- A `Skeleton` variant is last in the variant switcher and uses `loading`; its footprint matches the content it replaces.
- Empty states explain what is missing and the next useful action.
- Errors do not rely on color alone and keep recoverable content visible when possible.
- Loading while stale data exists preserves the loaded layout through `SkeletonScaffold` rather than blanking the component.

### Internationalization

- Read component strings with `useLabels("<slug>", defaultLabels, labels)` and locale with `useLocale(locale)` from `@/components/ui/i18n`. A pure helper that cannot read the provider uses `mergeLabels`.
- New or changed strings go in `src/lib/locales/messages.ts` and every locale file beside it.
- Demos do not pass `labels` or `locale`; the preview provider does. Demo-authored content uses `copy` keyed by `DemoLocale`.
- Arabic/RTL demo copy is part of the component, not an afterthought. Isolate numbers and Latin model names where needed so reading order stays correct.

## Playground and walkthrough

### Playground

- Controls are scoped to the variant they edit.
- Component change callbacks sync user-visible values back into controls, but transient internal component state never becomes a demo default.
- A demo's semantic local state uses `usePlaygroundValue`; a custom inspector control for a real prop declares `managedByDemo` instead of creating a parallel control.
- Generated Usage and snippets reproduce the visible state when copied. Overrides that compete with existing utilities carry Tailwind's important modifier.
- Inspect selects painted surfaces or direct text, not transparent layout-only wrappers, invisible elements, or playground chrome. Demo content remains selectable.
- Panels and sheets fit at desktop and 360px touch sizes: contents clip and scroll inside the panel, keep footer clearance, and persist exact snap/state values rather than lossy booleans.

### Walkthrough

Every ready component can play itself:

- `autoplay` off is the still start state the site prerenders.
- A demo with its own sequence takes `autoplay` and plays through `useMockRun`.
- Anything else gets a script in `src/lib/walkthrough/scripts.ts`, keyed by slug or `slug:Variant`.
- Scripts express what a person would do: hovers, clicks, keys, typing, scrolling, and waits. Select by role and visible text, not class.
- Mark popup-opening steps `popup: true` because cards cannot hold popups.
- Never click a copy control in a walkthrough; it must not write to the person's clipboard.
- Reduced motion keeps cards still. Play still runs, with the cursor jumping rather than gliding.
- Autoplay must not mount the whole catalog or decode every stream: respect the baked/static media and near-viewport player lifecycle already built into the site.

## Registry integration

For a new component:

1. Create `registry/<slug>/<slug>.tsx`, `demo.tsx`, `docs.ts`, and `playground.ts` when controls are useful.
2. Add the catalog entry in `src/lib/catalog.ts` with accurate category, reuse tag, pattern tags, variants, status, `added`, and `rtl` only when verified.
3. Register the demo in `src/components/docs/demo.tsx`.
4. Register docs in `src/lib/docs/index.ts`.
5. If it is a primitive or generally installable UI export, add its one-line re-export in `src/components/ui/`.
6. Add locale strings everywhere required.
7. Add a self-playing demo sequence or a walkthrough script.
8. If behavior is newly migrated to ui-sdk, add it to the `migrated` list in `src/lib/ui-sdk-integration.test.tsx`.
9. Let the registry build infer npm and registry dependencies from imports; do not hand-maintain dependency metadata.

For an existing component, preserve the slug, catalog identity, and public API unless the requested redesign explicitly changes them. Update docs, demos, playground wiring, and walkthroughs when behavior changes.

## Demo and docs

The demo is part of the product, not filler:

- realistic production-shaped data, not lorem ipsum;
- interactive enough that the hero moment can be experienced directly;
- covers variants through the switcher, with Skeleton last;
- exposes only meaningful live playground controls;
- supports the demo locales used by the site;
- has a still prerendered start state and a faithful playable sequence.

Docs must explain the mental model and real usage, not merely restate props:

- an import example;
- a realistic production example, including loading/data state when applicable;
- prop table with accurate types, defaults, sync callbacks, and consequences;
- a `types` block for the data model when it is non-trivial;
- interaction and accessibility notes only when they affect adoption.

## Verification

Run the checks appropriate to the change and fix failures:

```bash
node_modules/.bin/vp check
bun run test
```

Run `bun run test:e2e` for behavior, navigation, preview, overlay, keyboard, playground, walkthrough, or responsive changes. Use `verify-uilab` for browser proof whenever catalog, docs, previews, demos, or component behavior changed.

Browser verification must cover:

- light and dark themes;
- desktop width and 360px;
- keyboard operation and visible focus in selected, invalid, open, and current states;
- touch-accessible alternatives for hover affordances;
- reduced motion on and off;
- RTL when the catalog marks or should mark the component `rtl`;
- loading, empty, error, and interaction states that the component supports;
- playground control edits and callback synchronization when present;
- the walkthrough from card or preview Play, including popup-step behavior;
- card thumbnail and quick view, not only the detail page.

Capture evidence of the interaction and resulting state, not just a final static screenshot. A visual effect must be checked in motion: entrance, interruption, morph, exit, walkthrough playback, and reduced fallback.

## Self-improvement

When cooking exposes a mistake that could recur, finish with the cheapest durable guard that would have caught it:

- a mechanically recognizable pattern becomes a rule in `scripts/uilab-oxlint-plugin.mjs`;
- an observable contract becomes a unit or e2e test;
- a judgment or browser constraint becomes a rule in `AGENTS.md`.

Write the durable invariant, not a narrative of the incident.

## Anti-slop checklist

Before finishing, reject the work if any of these are true:

- the component is only a static arrangement of cards;
- uniqueness comes from arbitrary colors, shadows, borders, or one-off utilities;
- an existing primitive or recipe was duplicated instead of reused;
- the demo uses fake content that could not come from a product;
- hover is required to understand or operate the component;
- keyboard focus is missing, trapped, invisible, or illogical, or disappears in a selected/open/invalid state;
- loading swaps to a differently shaped placeholder or blank area;
- motion replays from zero, snaps at handoff, blocks input, uses `transition-all`, or lacks reduced behavior;
- playground controls drift out of sync, inspect invisible chrome, or copy examples that do not reproduce visible state;
- the component has neither a self-playing `autoplay` sequence nor a walkthrough script;
- a walkthrough selects by class, clicks copy, or omits `popup: true` for popup-opening steps;
- docs omit loading/data usage, sync callbacks, or the actual data model;
- the registry entry lacks catalog, demo, docs, locale, walkthrough, or re-export wiring it needs;
- verification only proves that the page renders.

## Finish

Report only the outcome and evidence pointers: what component was cooked, the hero interaction, checks run, browser/walkthrough states verified, and anything not verified. The code, demo, docs, playground behavior, walkthrough, and preview proof are the deliverable — not a design essay.
