<p align="center">
  <a href="https://uilab.tmih06.com">
    <img src=".github/assets/logo.png" width="72" height="72" alt="uilab logo">
  </a>
</p>

<h1 align="center">uilab</h1>

<p align="center">
  My personal UI lab: components I reuse, and new things I'm trying out.
  <br>
  <a href="https://uilab.tmih06.com"><strong>uilab.tmih06.com</strong></a>
  ·
  <a href="https://uilab.tmih06.com/components">Components</a>
  ·
  <a href="https://uilab.tmih06.com/docs/installation">Installation</a>
</p>

<p align="center">
  <a href="https://uilab.tmih06.com/components">
    <img src=".github/assets/screenshot.png" alt="uilab chart components: bar chart, dot histogram, tick gauge, mirror strips, radial dots, match field, radar chart and diverging bars">
  </a>
</p>

This is a workbench, not a UI library. Components here may change or disappear as I
experiment. To pull one into another project, the shadcn registry copies its source in:

```bash
npx shadcn@latest add https://uilab.tmih06.com/r/tool-approval-queue.json
```

## Develop

Requires Bun 1.4.5+ and Node.js 26.13.1+ (`.bun-version` and `.node-version` pin the expected toolchain).

```bash
bun install
bun dev                # http://localhost:5173
bun run build          # registry build (public/r) + Vite static build (dist)
bun run lint && bun run typecheck && bun run format:check
```

The site is a Vite static build. Native React prerenders each route at build time;
the browser hydrates it with [TanStack Redact](https://tanstack.com/redact) through
`@tanstack/redact/vite`.

## Layout

| Path                     | What                                                                                                                                                                                    |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `registry/<name>/`       | Components: the single source of truth. `demo.tsx` and `docs.ts` hold each component's preview and docs.                                                                                |
| `registry/use-mock-run/` | Scripted runs that drive every preview. No component depends on it.                                                                                                                     |
| `src/`                   | The site. `@/` resolves here and `@registry/` to `registry/`.                                                                                                                           |
| `src/components/ui/`     | Re-exports of each registry component, at the path it installs to in your project.                                                                                                      |
| `src/components/site/`   | Site chrome and the component grid. `src/components/docs/` holds the preview, code and install blocks.                                                                                  |
| `src/lib/catalog.ts`     | Component metadata: names, categories, reuse/type tags, variants.                                                                                                                       |
| `src/lib/site.ts`        | Brand values: name, URL, GitHub.                                                                                                                                                        |
| `src/globals.css`        | Theme tokens. The registry `theme` item is generated from this file.                                                                                                                    |
| `scripts/`               | `build-registry.mts` writes `registry.json` and runs `shadcn build` into `public/r/`; `prerender.mts` renders static HTML, source JSON, llms files, sitemap and OG images into `dist/`. |

## Add a component

1. Create `registry/<slug>/<slug>.tsx`, `demo.tsx` and `docs.ts`. Start the component
   file with the two license lines every component has; the registry build fails
   without them.
2. Add an entry to `src/lib/catalog.ts`, including one reuse tag (`reusable`, `ai` or
   `scenario`) and the type tags that describe it.
3. Build from the shared bricks, imported as `@/components/ui/<name>` (add the re-export in
   `src/components/ui/`). Take shared
   looks from `@/lib/recipes` and motion values from `@/lib/motion-tokens`. The registry build reads each file's imports and fills in npm
   and registry dependencies on its own.
4. Register the demo in `src/components/docs/demo.tsx` and the docs in `src/lib/docs/index.ts`.
5. Give it a walkthrough, the short play-through the home page cards run on their own and
   the preview's Play button starts. A demo with a sequence of its own (a stream, a deploy)
   plays it when `autoplay` is on; anything else gets a script in
   `src/lib/walkthrough/scripts.ts`: the clicks, keys and typing a person would use.

## Translations

Wrap your app in `I18nProvider` (`shadcn add https://uilab.tmih06.com/r/i18n.json`;
components that need it pull it in) to set every component's language once:

```tsx
<I18nProvider locale="ar" messages={messages}>
  <App />
</I18nProvider>
```

`messages` is keyed by component, each value being that component's `Labels`:
`{ "stat-grid": { loading: "…" } }`. Anything left out stays English, and a `labels`
prop still wins. Set `dir` and `lang` on your own markup.

To add a language to this site, copy `src/lib/locales/ar.tsx` to `src/lib/locales/<code>.tsx`,
translate it, and add one entry to `src/lib/locales/index.ts`. `vp check` lists any string
you missed. [`src/lib/locales/ar.tsx`](src/lib/locales/ar.tsx) is also a starting point for your
own project.

## License

MIT. uilab is a fork of TUFFUI; both copyright notices are retained in `LICENSE` and in
the license lines at the top of each component file.
