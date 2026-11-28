## Commits

Use Conventional Commits for commit messages: `<type>(<scope>): <summary>`. The scope is optional. Use imperative mood for the summary, and choose the type that best describes the change, such as `feat`, `fix`, `docs`, `test`, `refactor`, `perf`, `build`, `ci`, `chore`, or `revert`.

## Deployment

Cloudflare auto-deploys the site on every commit — each pushed commit goes live to production with no separate release step. The deployment is a Cloudflare Workers static-assets site serving the `dist/` build (`wrangler.jsonc`); `bun run cf:deploy` deploys manually and is normally unnecessary.

## Tooling

- This project uses Vite+ (`vp`). `bun run dev`/`build`/`lint`/`format`/`test` forward to `vp dev`/`vp build`/`vp lint`/`vp fmt`/`vp test`; `vp check` runs format + lint + typecheck in one pass. Tests are Vitest (`vite-plus/test`), not bun:test.
- Lint and format configuration live in the `lint`/`fmt` blocks of `vite.config.ts` — there is no `oxlint.config.ts` or `.oxfmtrc.json`. `vp lint` ignores those standalone files. The `@typescript-eslint/await-thenable` override at the top of the lint rules exists because the oxlint version bundled in vite-plus rejects the options `@cloudflare/oxlint-config` passes to that rule; remove it only if a future vite-plus accepts them.
- `redact()` from `@tanstack/redact/vite` is typed as returning `any`; the cast in the `lazyPlugins` callback and its oxlint-disable comment are deliberate.
- `bun run doctor` runs react-doctor (deterministic React scanner). Config lives in `doctor.config.ts`, which excludes `dist/`, `dist-server/`, `.swarm/`, and `public/r/`.
- The local pre-commit hook (`.git/hooks/pre-commit`, not committed) runs `react-doctor --staged --scope lines --blocking warning`: only findings on lines you actually changed block a commit. Pre-existing findings in touched files do not. The hook is local to this clone — reinstall with `bunx react-doctor@0.9.23 install` and re-apply `--scope lines` plus the `exit 1` fix if regenerated (the stock installer writes `--blocking warning` without line scoping and swallows the failure exit code). Do not enable `vp hooks`/Vite+ pre-commit hooks without reconciling with this hook first — `vp hooks enable` sets `core.hooksPath`, which would bypass `.git/hooks/pre-commit`.
