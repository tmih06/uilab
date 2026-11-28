<p align="center">
  <a href="https://uilab.tmih06.com">
    <img src=".github/assets/logo.png" width="72" height="72" alt="uilab logo">
  </a>
</p>

<h1 align="center">uilab</h1>

<p align="center">
  Free, MIT-licensed React components for AI chat and agent interfaces.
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

81 components for the parts of AI products generic UI kits don't cover: tool-call
approvals, agent plans and traces, streaming chat, memory, usage meters and charts for
agent data. They are distributed as a shadcn registry, so installing one copies its
source into your project:

```bash
npx shadcn@latest add https://uilab.tmih06.com/r/tool-approval-queue.json
```

No Pro tier, no signup, nothing locked.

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

| Path                         | What                                                                                                     |
| ---------------------------- | -------------------------------------------------------------------------------------------------------- |
| `registry/<name>/`           | Components: the single source of truth. `demo.tsx` and `docs.ts` hold each component's preview and docs. |
| `registry/use-mock-run/`     | Scripted runs that drive every preview. No component depends on it.                                      |
| `lib/catalog.ts`             | Component metadata: names, categories, variants.                                                         |
| `lib/site.ts`                | Brand values: name, URL, GitHub.                                                                         |
| `src/globals.css`            | Theme tokens. The registry `theme` item is generated from this file.                                     |
| `scripts/build-registry.mts` | Writes `registry.json`, then runs `shadcn build` into `public/r/`.                                       |
| `scripts/prerender.mts`      | Renders the Vite app to static HTML, source JSON, llms files, sitemap and OG images in `dist/`.          |     |

## Add a component

1. Create `registry/<slug>/<slug>.tsx`, `demo.tsx` and `docs.ts`. Start the component
   file with the two license lines every component has; the registry build fails
   without them.
2. Add an entry to `lib/catalog.ts`.
3. Import shared primitives as `@/components/ui/<name>` and motion values from
   `@/lib/motion-tokens`. The registry build reads each file's imports and fills in npm
   and registry dependencies on its own.
4. Register the demo in `components/docs/demo.tsx` and the docs in `lib/docs/index.ts`.

## License

MIT. Free for personal and commercial use; keep the license lines at the top of each file. uilab is a fork of TUFFUI maintained by tmih06; both copyright notices are retained in `LICENSE`.
