---
name: cook
description: Design and ship a complete uilab component, or elevate an existing one, so it is visually distinctive inside the uilab system, impressive in motion and detail, interactive, installable, documented, translated, responsive, accessible, and verified. Use when asked to cook, create, edit, polish, or reinvent a component.
---

# Cook a uilab component

A construction skill. It turns a vague component idea or an existing rough component into a finished registry entry that feels intentionally designed rather than generated. The result must be unique in concept and execution while remaining unmistakably uilab: calm, dense, borderless, interactive, and precise.

If invoked with no component or direction, ask only for the missing brief:

> What component should I cook, and what should it help the user understand or do?

Otherwise start immediately. Do not ask for permission to use the existing design system; that is the default.

## Quality bar

A cooked component is not a styled screenshot. It must ship with everything a real component needs:

- a useful job, clear data contract, and sensible defaults;
- composition from registry primitives, recipes, surfaces, ui-sdk behavior, motion tokens, and theme tokens;
- interaction states: hover, press, focus-visible, selected, disabled, loading, empty, and error or failure where meaningful;
- responsive container behavior, touch access to hover-only affordances, keyboard access, RTL support where the layout can support it, and reduced-motion behavior;
- translations through `useLabels` and `useLocale`, with demo copy in every supported demo locale;
- a realistic interactive demo, playground controls when they expose meaningful props, docs, usage examples, prop tables, types, catalog metadata, and registry registration;
- static checks, unit coverage where behavior merits it, browser verification in light and dark at desktop and 360px, keyboard verification, and reduced-motion verification.

Unique does not mean alien. Impressive comes from information design, state choreography, exact spacing, meaningful motion, and interaction depth — not arbitrary gradients, novelty for its own sake, one-off tokens, or visual effects that fight the uilab system.

## Read first

Before designing or editing, read:

1. `AGENTS.md` in full. Its rules override neighboring code.
2. The catalog entries and nearby components that solve adjacent jobs.
3. `registry/recipes`, `src/lib/motion-tokens.ts`, `src/lib/theme-tokens.ts`, and the primitives in `src/components/ui/` that this component can reuse.
4. For editing: the component's implementation, demo, docs, playground controls, tests, and call sites. Preserve its public API unless the user asked for a breaking redesign.
5. For a visual reference: use `extract-taste` to measure the reference instead of copying from memory or guessing values. Recreate the effect with original content; do not copy names, logos, photographs, illustrations, icons, or text.

## Design pass

Write the component contract before coding. Keep it brief but concrete:

- **Job:** what the user understands or accomplishes faster because this component exists.
- **Hero moment:** the one memorable interaction or visual effect. Examples: a morphing density field, a live causal trace, a spatial diff, a magnetic approval flow. One hero moment only; everything else supports it.
- **Data:** the minimal props needed to render from real product data.
- **Interaction:** what can be clicked, dragged, selected, expanded, filtered, scrubbed, or inspected — and what each action changes.
- **States:** loading, loaded, empty, error, partial/stale data, disabled, and reduced motion.
- **Shape:** shell/panel/inset layering, width cap, container breakpoints, and density.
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

### Implementation

- New components live in `registry/<slug>/` as `<slug>.tsx`, `demo.tsx`, `docs.ts`, and `playground.ts` when controls are useful.
- Start implementation files with the exact license lines used by existing registry components. The registry build fails without them.
- Compose from bricks before writing markup: `surface`, `action-button`, `field`, `list-row`, `scroll-area`, `text-field`, `select-field`, `choice-controls`, `segmented-control`, `tab-panels`, `modal-sheet`, `popover-panel`, `action-menu`, `tooltip-hint`, `status-pill`, `progress-bar`, `loading-skeleton`, `loader`, `empty-state`, `text-morph`, and `key-hint`.
- Use `@/lib/recipes` for shared looks. Do not restate recipe class strings locally. Add a shared token or recipe when the look is reusable; do not fork the design system for one component.
- Use `@ui-sdk/react` behavior through existing registry primitives first. For unwrapped behavior, read `node_modules/@ui-sdk/react/docs/llms.txt` and the relevant component docs before writing roles or keyboard handlers.
- Interactive behavior is real: controls mutate visible state, selection is inspectable, keyboard and touch work, and async-looking behavior has honest loading/settled states. Do not fake interactivity with hover-only decoration.
- Anything scrollable uses the shared scrolling recipe. Widths are fluid with a cap; use `min-w-0`; no horizontal overflow at 360px. Components respond to their container with container queries.
- Respect logical properties (`ps`, `pe`, `start`, `end`) and `dvh`; charts are the only deliberate left-to-right exception.
- Phosphor icons use `fill` by default and `bold` for line glyphs.
- Entrance is CSS from a resting end state (`starting:`), not server-invisible Motion initial state. Popups grow from their transform origin; sheets slide from their edge.
- Motion uses `@/lib/motion-tokens`; animate transform, opacity, translate, scale, and clip-path. Keep input responsive while motion runs. Gate non-MotionConfig-covered paths with `useReducedMotion` or `motion-reduce:`.
- Loops mean work is in progress and must stop when work stops. Ambient motion needs a purpose and a reduced/static mode.
- Frame loops, observers, listeners, timers, and measurement code run only while needed and clean up.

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

- Read component strings with `useLabels("<slug>", defaultLabels, labels)` and locale with `useLocale(locale)` from `@/components/ui/i18n`.
- New or changed strings go in `src/lib/locales/messages.ts` and every locale file beside it.
- Demos do not pass `labels` or `locale`; the preview provider does. Demo-authored content uses `copy` keyed by `DemoLocale`.
- Arabic/RTL demo copy is part of the component, not an afterthought. Isolate numbers and Latin model names where needed so reading order stays correct.

## Registry integration

For a new component:

1. Create `registry/<slug>/<slug>.tsx`, `demo.tsx`, `docs.ts`, and `playground.ts` when controls are useful.
2. Add the catalog entry in `src/lib/catalog.ts` with accurate category, reuse tag, pattern tags, variants, status, `added`, and `rtl` only when verified.
3. Register the demo in `src/components/docs/demo.tsx`.
4. Register docs in `src/lib/docs/index.ts`.
5. If it is a primitive or generally installable UI export, add its one-line re-export in `src/components/ui/`.
6. Add locale strings everywhere required.
7. If behavior is newly migrated to ui-sdk, add it to the `migrated` list in `src/lib/ui-sdk-integration.test.tsx`.
8. Let the registry build infer npm and registry dependencies from imports; do not hand-maintain dependency metadata.

For an existing component, preserve the slug, catalog identity, and public API unless the requested redesign explicitly changes them. Update docs and demos when behavior changes.

## Demo and docs

The demo is part of the product, not filler:

- realistic production-shaped data, not lorem ipsum;
- starts still and moves when used; no scripted walkthrough as the primary proof;
- interactive enough that the hero moment can be experienced directly;
- covers variants through the switcher, with Skeleton last;
- exposes only meaningful live playground controls;
- supports the demo locales used by the site.

Docs must explain the mental model and real usage, not merely restate props:

- an import example;
- a realistic production example, including loading/data state when applicable;
- prop table with accurate types, defaults, and consequences;
- a `types` block for the data model when it is non-trivial;
- interaction and accessibility notes only when they affect adoption.

## Verification

Run the checks appropriate to the change and fix failures:

```bash
node_modules/.bin/vp check
bun run test
```

Run `bun run test:e2e` for behavior, navigation, preview, overlay, keyboard, or responsive changes. Use `verify-uilab` for browser proof whenever catalog, docs, previews, demos, or component behavior changed.

Browser verification must cover:

- light and dark themes;
- desktop width and 360px;
- keyboard operation and visible focus;
- touch-accessible alternatives for hover affordances;
- reduced motion on and off;
- RTL when the catalog marks or should mark the component `rtl`;
- loading, empty, error, and interaction states that the component supports;
- card thumbnail and quick view, not only the detail page.

Capture evidence of the interaction and resulting state, not just a final static screenshot. A visual effect must be checked in motion: entrance, interruption, morph, exit, and reduced fallback.

## Anti-slop checklist

Before finishing, reject the work if any of these are true:

- the component is only a static arrangement of cards;
- uniqueness comes from arbitrary colors, shadows, borders, or one-off utilities;
- an existing primitive or recipe was duplicated instead of reused;
- the demo uses fake content that could not come from a product;
- hover is required to understand or operate the component;
- keyboard focus is missing, trapped, invisible, or illogical;
- loading swaps to a differently shaped placeholder or blank area;
- motion replays from zero, snaps at handoff, blocks input, or lacks reduced behavior;
- docs omit loading/data usage or the actual data model;
- the registry entry lacks catalog, demo, docs, locale, or re-export wiring it needs;
- verification only proves that the page renders.

## Finish

Report only the outcome and evidence pointers: what component was cooked, the hero interaction, checks run, browser states verified, and anything not verified. The code, demo, docs, and preview proof are the deliverable — not a design essay.
