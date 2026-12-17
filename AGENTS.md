## Layout

```
registry/<slug>/    components: <slug>.tsx, demo.tsx, docs.ts. The only source of truth.
src/                the site. `@/` means `src/`, `@registry/` means `registry/`.
  components/ui/    one-line re-exports of registry/<slug>: the path components import and users install to
  components/site/  site chrome and the card grid     components/docs/  preview, code and install blocks
  lib/              site code, plus the `@/lib/utils`, `recipes` and `motion-tokens` install paths
  pages/            routes                             globals.css       theme tokens
scripts/            registry build, prerender, headers, dev-server and oxlint plugins
e2e/                Playwright
```

A new registry component adds its re-export in `src/components/ui/`. Site-only code never goes in `registry/`.

## Design

uilab is a personal lab: the components and their controls are the page. The look is calm, dense and Linear-like. Agree on a layout in a few lines before a broad restyle.

Every component follows these rules. Older ones may drift; bring the lines you touch into line, and copy from the rules rather than from a neighbouring file. For a new frame, `registry/stat-grid` shows the shape.

### Bricks and recipes

- `@/lib/recipes` (`registry/recipes`) holds the shared looks: fills, corners, control heights, text sizes, transitions, the entrance, floating popups, loading blocks, scrollbars and chart legends. Change a look there. Do not restate one as a class string in a component.
- The theme ships short utilities for the rest: `ease-ui-out`, `ease-ui-in-out`, `ease-drawer`, `bg-tint-faint`/`-soft`/`bg-tint`/`-strong`, `bg-surface-hover`/`-focus` and `bg-negative-soft`. Add a token to `src/globals.css` and `src/lib/theme-tokens.ts` rather than writing an arbitrary value twice.
- Anything that scrolls takes its overflow from `scrolling` (`x`, `y`, `both`, or hidden for strips), so every bar looks like `ScrollArea`'s.
- The base bricks are `surface` (frames), `action-button` (`Button`, `IconButton`, `ToggleButton`, and `Pressable` for a button you draw yourself), `field` (inputs and field-shaped triggers), `list-row` (menu rows and navigation pills) and `scroll-area` (scrolling regions).
- Build a component from bricks. Extend one through its `variant`/`size`, `className`, or its class function (`buttonClasses`, `fieldClasses`, `listRowClasses`) on another element. When no brick fits, add one built from the recipes.
- `src/lib/recipes.test.ts` enforces this for every component.

### Translations

- Read strings with `useLabels("<slug>", defaultLabels, labels)` and the locale with `useLocale(locale)` from `@/components/ui/i18n`; never merge defaults by hand. A pure helper that cannot read the provider uses `mergeLabels`. A second set of strings in one component is `"<slug>.<part>"`.
- A new or changed string goes into `src/lib/locales/messages.ts` and every file beside it; the type check lists what is missing.
- Demos do not pass `labels` or `locale`: the preview's provider does. Their own content is `copy` by `DemoLocale`.
- A new language is `src/lib/locales/<code>.tsx` (`satisfies AllMessages`) and one entry in `src/lib/locales/index.ts`.

### Compose from primitives

Build from what `@/components/ui/*` already has before writing markup: `surface` (frame, header, icon tile), `action-button`, `text-field`, `select-field`, `choice-controls`, `segmented-control`, `tab-panels`, `modal-sheet`, `popover-panel`, `action-menu`, `tooltip-hint`, `status-pill`, `progress-bar`, `loading-skeleton`, `loader`, `empty-state`, `text-morph`, `key-hint`. A missing variant belongs in the primitive.

### Surfaces

- Depth is background steps: `Shell` (`surface`) holds `Panel`s (`surface-inset`), a panel holds `Inset`s, controls sitting on them are raised or tinted. Frames are borderless and flat.
- Shadows mark things that float (popups, dialogs, a control's thumb). The primary button is a flat neutral pill that inverts the theme; use one primary per view.
- Radius by role: shell `rounded-[1.375rem]` with `p-1.5`, panel `rounded-2xl`, inset and list row `rounded-xl`, buttons, fields and pills `rounded-full`.
- Spacing: `gap-1.5` between panels, `gap-2`/`gap-3` within content, `p-4` inside a panel.

### Type, colour, icons

- Sizes: `text-[0.9375rem]` titles, `text-[0.8125rem]` body and controls, `text-xs` meta, `text-[0.6875rem]` the smallest. `font-medium` is the emphasis weight. Changing numbers use `tabular-nums` or `TextMorph`.
- Colour comes from tokens (`src/globals.css`): `brand`, `positive`, `negative`, `warning` and the surfaces. Anything that can stand on its own has a solid fill (`solid` in recipes), so nothing shows through it. See-through tints (`tint`) are only for things inside a surface: inset, icon tile, hover and selection. Literal colours are for data series only, and must read in light and dark. A user-selectable accent or hue derives its foreground from measured contrast; never assume white or black passes AA.
- Control heights are `h-8` and `h-9`.
- Icons are Phosphor: `fill` by default, `bold` for line glyphs (check, x, arrows, carets). `strokeWidth` is inert on Phosphor glyphs; choose the weight instead.

### Responsive

- Components respond to their container, not the viewport: `@sm:`, `@md:`, `@max-sm:`. `Shell` is already an `@container`; a component without one declares its own. Viewport breakpoints are for site chrome. A container variant is inert without a container ancestor, so pair it with the viewport variant when the behaviour must also hold in uncontainerized site chrome.
- Fluid width with a cap (`max-w-sm`, `md`, `xl` or `2xl`), `min-w-0` on flex children, no horizontal page scroll at 360px. Narrow layouts wrap actions, truncate text with room for it, or scroll inside the component rather than pushing the page sideways.
- Everything revealed on hover is also reachable by touch and keyboard. Do not show a hover-only tool on a coarse pointer when its behaviour cannot enable there. Interactive targets are at least 24px even when their visible glyph is smaller.
- Use `dvh` for viewport heights and logical properties (`ps`, `pe`, `start`, `end`) for direction. Charts whose geometry is deliberately left-to-right are the exception.

### ui-sdk

Interactive behaviour (focus, keyboard, dismissal, ARIA) comes from `@ui-sdk/react`; styling is ours.

- Use the registry primitive that wraps it first. For a behaviour none wraps (listbox, tree, date picker, toggle, toolbar, scroll area, …), read `node_modules/@ui-sdk/react/docs/llms.txt` and the component's page before hand-rolling roles or key handlers.
- Import per entry (`@ui-sdk/react/dialog`), style through `data-*` state attributes, and animate popups with `data-starting-style`/`data-ending-style`.
- Popups render in the browser's top layer, so they need no portal. `presentation="auto"` makes them sheets on small touch screens (`docs/popups.md`); check the sheet styling at 360px when using it.
- Add each newly migrated component to the `migrated` list in `src/lib/ui-sdk-integration.test.tsx`.

### Performance

- Prefer CSS (transitions, container queries) to JavaScript animation and measurement. Frame loops and observers run only while needed, batch forced measurement to at most once per frame, and clean up.
- Keep expensive mounting, chunk loading and demo startup out of the scroll path: schedule them when visible or idle. Idle work uses `scheduleIdle` from `@/lib/component-utils`, which feature-detects `requestIdleCallback` and supplies the Safari fallback.
- During drags and frame-by-frame transitions, write transforms or transient visual data attributes directly to the element instead of re-rendering a heavy subtree every frame; sync React state when the gesture settles.
- A component needs no dependency beyond React, Motion, Phosphor, ui-sdk and `cn` unless it earns one.

### Easy to use

- Works from its data props alone, with sensible defaults. Stateful props come as `value`/`defaultValue`/`onValueChange` (or `open`/`onOpenChange`). `className` merges through `cn`.
- State fills (invalid, open, selected or current) never override or blend away keyboard focus; the focus treatment stays visible in every state.
- Strings are overridable through a `labels` prop; number and date formats take `locale`. See Translations.
- Data-backed components cover loading and empty states. A `Skeleton` variant is last in the switcher and has a `loading` prop; the registry build enforces this.

### Playground

- Controls are scoped to the variant they edit. Component change callbacks sync user-visible values back into the controls, but transient internal component state never becomes a demo default. A demo's semantic local state uses `usePlaygroundValue`; a custom inspector control for a real prop declares `managedByDemo` instead of creating a parallel control.
- Generated Usage and snippets reproduce the visible state when copied; overrides that compete with existing utilities carry Tailwind's important modifier.
- Inspect selects painted surfaces or direct text, not transparent layout-only wrappers, invisible elements or playground chrome. Demo content stays selectable.
- Panels and sheets fit at desktop and 360px touch sizes: their contents clip and scroll inside the panel, keep footer clearance, and persist exact snap/state values rather than lossy booleans.
- Serialization of component or playground data is bounded and cycle-aware. Demo data can contain icons and React elements, so never deep-walk or stringify it as though it were plain JSON.

### Browser behaviour

- Persisted UI preferences must not flash or mismatch prerendered HTML: server and first client render use the same default, stored values apply through a pre-paint bootstrap plus `useSyncExternalStore`, and parsers keep legacy stored values valid.
- `getBoundingClientRect()` includes transforms. When measuring inside a scaled stage, divide out the scale or use offset geometry; name the coordinate space a measurement is in.
- An invisible control is inert: an `opacity-0` or visibility-hidden hit target takes `pointer-events-none` until hover, focus or touch makes it visible. When responsive CSS hides a control's visible label, the control still needs an accessible name.
- Generated snippets and copied examples escape interpolated data as code, not as text; test that the copied result pastes and renders the same state.
- Search and filter keywords stay item-specific; shared category names belong to category controls rather than being copied onto every item.

### Installable

`registry/<slug>/` is installed into other projects, so it may rely only on Tailwind defaults, shadcn tokens and the tokens and easings listed in `src/lib/theme-tokens.ts`. Other utilities defined in `src/globals.css` (`animate-*`, `label`, `stagger-in`) stay in site code. A new primitive also needs its re-export in `src/components/ui/`. Other steps: README "Add a component".

### Walkthrough

Every component can play itself, so a card shows it working without a click.

- The card on the home page plays it on a loop while it rests near the viewport, and goes back to the still start state once the pointer has rested on it for 300ms (or keyboard focus is on it). The preview and the full page have a Play button for the same run, and a person using the demo ends it.
- A demo with its own sequence takes `autoplay` and plays it through `useMockRun`; `autoplay` off is the still start state the site prerenders. Anything else gets a script in `src/lib/walkthrough/scripts.ts`, keyed by slug (`slug:Variant` for one variant): hovers, clicks, keys and typing with a ghost cursor. Mark the steps that open a popup `popup: true`: the card cannot hold one, so it skips them.
- Scripts are site code, so they never go in `registry/`. Select by role and visible text, not by class. `src/lib/walkthrough/walkthrough.test.ts` fails for a component with neither.
- Every run also shows a compact keyboard-only navigation pass, with the pressed keys pinned inside the stage. Card reels lead with it so shortened loops still include it; full-length previews finish with it.
- Reduced motion: cards stay still; Play still runs, with the cursor jumping rather than gliding.
- Autoplay must not mount the whole catalog or decode every stream: resting cards use baked or static media, players are created only near the viewport and released offscreen, and opening a preview stops card playback so the preview owns the live demo.

### Done means

`vp check` and `bun run test` pass, and the preview has been looked at in light and dark, at 360px and desktop width, and by keyboard, and its walkthrough has been played. `bun run test:e2e` covers desktop and mobile Chrome for behaviour changes.

### Self-improvement

When a fix addresses a mistake that could recur, finish with the cheapest guard that would have caught it: a mechanically recognizable pattern becomes a rule in `scripts/uilab-oxlint-plugin.mjs`, an observable contract becomes a unit or e2e test, and a judgment or browser constraint becomes a rule in this file. Write the durable invariant, not a narrative of the incident.

## Motion

Motion explains a change. Every animation has a meaning, a start point, a path and an end point; name all four, or leave the change instant.

| Change        | Meaning                    | Start → end                                                     |
| ------------- | -------------------------- | --------------------------------------------------------------- |
| Enter         | this just arrived          | its source (trigger, edge, or 6px below), faded → resting place |
| Morph         | same thing, new shape      | old bounds and content → new bounds and content                 |
| Move, reorder | same thing, new place      | old position → new position                                     |
| Value change  | this much changed          | previous value → new value, never replayed from zero            |
| Press         | input received             | rest → `scale-[0.97]` → rest                                    |
| Exit          | it went back or was closed | resting place → toward its source, faster than it entered       |

### Entrance

- Every component arrives with an entrance. The outermost frame owns it; its parts may stagger inside it (40ms apart, 280ms at most). Nested primitives ride along with it.
- The resting markup is the end point. The site prerenders components and builds card thumbnails from that markup, so write the entrance as CSS from a start state (`starting:opacity-0 starting:translate-y-1.5`). Motion's `initial` writes the start state into the server HTML and leaves it invisible there; keep it for things added after mount (`AnimatePresence initial={false}`).
- Popups grow from `origin-(--transform-origin)`, sheets slide from their edge.

### Prefer morph

When one thing becomes another (collapsed → expanded, loading → loaded, idle → busy → done, variant → variant, card → preview), keep the element and transform it instead of swapping it:

- Motion `layout`/`layoutId` with `spring`; `layout="position"` on text so it does not stretch.
- Cross-fade the contents while the frame changes shape. A skeleton has the footprint of the content that replaces it.
- A shared highlight slides between tabs, segments and filters.
- `src/components/site/quick-view-morph.ts` is the reference for a large surface. A component that arrives by morph does not play its entrance again at hand-over.

### Smooth

- **No snap without purpose**: everything must be smooth. Every visual transition (position, size, bounds, clipped text, shifted metadata, opacity, surface colour) must animate, clip, or cross-fade cleanly between its resting states — never leave an element overhanging, abruptly cutting off, or jumping at hand-over. Only intentional instant transitions (such as keyboard-initiated changes or reduced-motion fallbacks) may skip motion.
- Curves and durations come from `@/lib/motion-tokens`: `enter`, `exit`, `spring`, `EASE_IN_OUT` for movement on screen. Large surfaces may run up to about 440ms.
- Animate `transform`, `translate`, `scale` and `opacity` by default. Use `clip-path` only when clipping is the meaning of the change; large surface morphs stay compositor-only rather than animating width, height, position or clipping every frame. Never write `transition: all` / `transition-all`; name the exact properties.
- Interruptible: a transition or spring continues from where it is when the target changes (read live computed state and recover untransformed target geometry rather than snapping or reversing blindly). Input is never blocked while it runs.
- Keyboard-initiated changes are instant.
- Looping motion means work is in progress, and stops when the work does.

### Reduced motion

Every component has a reduced mode, driven by `prefers-reduced-motion`. It reduces movement and keeps the meaning:

| Full                    | Reduced                               |
| ----------------------- | ------------------------------------- |
| rise, slide, scale      | fade                                  |
| morph, layout, move     | new shape at once, contents fade      |
| stagger                 | all together                          |
| count, roll, path draw  | final value at once                   |
| spinner, pulse, ambient | still, with the state in text or icon |

- `<MotionConfig reducedMotion="user">` covers transforms, layout, size and position. It does not cover `d`, `pathLength`, `filter`, `clip-path`, delays or `element.animate()`: gate those with `useReducedMotion` or `matchMedia`.
- In CSS use `motion-reduce:` to drop the movement and keep the opacity transition.

### Check

Watch the entrance, each morph and the exit with reduced motion off and on, then look at the component's card thumbnail and quick view.

## Commits

Use Conventional Commits for commit messages: `<type>(<scope>): <summary>`. The scope is optional. Use imperative mood for the summary, and choose the type that best describes the change, such as `feat`, `fix`, `docs`, `test`, `refactor`, `perf`, `build`, `ci`, `chore`, or `revert`.

## Deployment

Cloudflare auto-deploys the site on every commit — each pushed commit goes live to production with no separate release step. The deployment is a Cloudflare Workers static-assets site serving the `dist/` build (`cloudflare.config.ts`); `bun run cf:deploy` deploys manually and is normally unnecessary.

## Tooling

- This project uses Vite+ (`vp`). `bun run dev`/`build`/`lint`/`format`/`test` forward to `vp dev`/`vp build`/`vp lint`/`vp fmt`/`vp test`; `vp check` runs format + lint + typecheck in one pass. Tests are Vitest (`vite-plus/test`), not bun:test.
- Lint and format configuration live in the `lint`/`fmt` blocks of `vite.config.ts` — there is no `oxlint.config.ts` or `.oxfmtrc.json`. `vp lint` ignores those standalone files. The `@typescript-eslint/await-thenable` override at the top of the lint rules exists because the oxlint version bundled in vite-plus rejects the options `@cloudflare/oxlint-config` passes to that rule; remove it only if a future vite-plus accepts them.
- Project-specific lint rules live in `scripts/uilab-oxlint-plugin.mjs` and are registered in `vite.config.ts`. When a fixed mistake is mechanically recognizable, add a rule there instead of only documenting it.
- `redact()` from `@tanstack/redact/vite` is typed as returning `any`; the cast in the `lazyPlugins` callback and its oxlint-disable comment are deliberate.
