## Commits

Use Conventional Commits for commit messages: `<type>(<scope>): <summary>`. The scope is optional. Use imperative mood for the summary, and choose the type that best describes the change, such as `feat`, `fix`, `docs`, `test`, `refactor`, `perf`, `build`, `ci`, `chore`, or `revert`.
## Tooling

- `bun run doctor` runs react-doctor (deterministic React scanner). Config lives in `doctor.config.ts`, which excludes `dist/`, `dist-server/`, `.swarm/`, and `public/r/`.
- The local pre-commit hook (`.git/hooks/pre-commit`, not committed) runs `react-doctor --staged --scope lines --blocking warning`: only findings on lines you actually changed block a commit. Pre-existing findings in touched files do not. The hook is local to this clone — reinstall with `bunx react-doctor@0.9.23 install` and re-apply `--scope lines` plus the `exit 1` fix if regenerated (the stock installer writes `--blocking warning` without line scoping and swallows the failure exit code).
