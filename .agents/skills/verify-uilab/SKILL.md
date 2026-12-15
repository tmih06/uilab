---
name: verify-uilab
description: Verify the uilab web workbench in a real browser; use when changing catalog, component preview, quick-view, command palette, docs, or registry demo behavior.
---

# Verify uilab

uilab's primary surface is the static React/Vite web workbench. Its secondary surfaces are the generated shadcn registry JSON endpoints under `/r/` and the prerendered docs/LLM files; both are reached through the same web server.

## Launch

Install once per checkout:

```bash
bun install
```

Start an isolated dev server on a port you own. Do not use `bun dev` for verification because the default port may already belong to another run:

```bash
PORT=5184
mkdir -p test-results/verification
LOG="test-results/verification/uilab-dev-$PORT.log"
PIDFILE="test-results/verification/uilab-dev-$PORT.pid"
./node_modules/.bin/vp dev --host 127.0.0.1 --port "$PORT" --strictPort >"$LOG" 2>&1 &
echo $! >"$PIDFILE"
```

Wait for readiness, then run the doctor:

```bash
until curl -fsS "http://127.0.0.1:$PORT/" >/dev/null; do sleep 0.2; done
.agents/skills/verify-uilab/helpers/doctor.mjs "http://127.0.0.1:$PORT/" --pidfile "$PIDFILE"
```

Ready means the server answers and a real browser reaches `html[data-uilab-hydrated="true"]` with `#content` present. Vite's own ready line is not sufficient. Devtools may log Agentation `ERR_CONNECTION_REFUSED` noise in a network-isolated VM; that external integration is unrelated unless the feature under test uses Agentation.

Two instances can run side by side when they use different ports. There is no shared data directory or auth state. Playwright browser contexts are isolated by default.

Teardown is in Cleanup below; always run it, including after a failed proof.

## Doctor

Run this first whenever anything looks off:

```bash
.agents/skills/verify-uilab/helpers/doctor.mjs "http://127.0.0.1:$PORT/" --pidfile "$PIDFILE"
```

It is read-only. It verifies that the port is owned by the PID this run started, the route returns a successful response, client hydration completes, and the app's `#content` shell exists. If it fails, inspect `test-results/verification/uilab-dev-$PORT.log`; do not drive the instance.

## Drive

Use Playwright with the repo's `@playwright/test` dependency. Drive the same routes and controls a user touches; do not call internal setters or test-only endpoints. Stable handles already present in the app and e2e suite include:

- hydrated shell: `html[data-uilab-hydrated="true"]`
- catalog content: `#content`
- component card: `#content ul.grid > li > a[href="/components/<slug>"]`
- component demo: `[data-testid="component-demo"]`
- quick-view/dialogs: role `dialog`
- command palette: `Control+K`, then role `combobox` named like `search components and docs`
- variant/width/theme controls inside previews: role `radio` or `button` with visible names
- component pages: `/components/<slug>`; for example `/components/agent-avatar`

A minimal drive script runs from the repo root with `node --input-type=module` and imports `chromium` from `@playwright/test`. Existing interaction patterns are in `e2e/helpers.ts`, but verification scripts should perform assertions and capture evidence themselves rather than depending on Vitest/Playwright test-runner fixtures.

The feature map in `features/` lists the user journeys and proof states. Pick the affected features; do not prove only the easiest entry point when a change affects several.

## Evidence

Create one directory per run:

```bash
EVIDENCE="test-results/verification/$(date +%Y%m%d-%H%M%S)-<feature>"
mkdir -p "$EVIDENCE"
```

`test-results/` is gitignored, so evidence is local proof rather than committed binary noise. Cleanup must not remove it.

A proof must capture the action and resulting state, not just the final screen. Capture at least:

- a screenshot before or during the user action;
- a screenshot after the observable result;
- relevant console/page errors;
- side effects appropriate to the feature, such as the URL after navigation/filtering, an opened dialog, copied text where permission allows, or registry JSON response content.

Use the helper for baseline captures:

```bash
.agents/skills/verify-uilab/helpers/capture-page.mjs \
  --url "http://127.0.0.1:$PORT/components/agent-avatar" \
  --out "$EVIDENCE" \
  --name agent-avatar-demo \
  --selector '[data-testid="component-demo"]'
```

The helper writes `agent-avatar-demo.png` and `agent-avatar-demo.console.json`. Add `--expect-clean` when unrelated integrations are not expected to log errors. For interaction sequences, use a small Playwright script and save intermediate screenshots into the same evidence directory.

Mocks are allowed only at existing production boundaries. The repo already mocks `https://api.github.com/**` in e2e because the site displays GitHub metadata; use the same response shape (`{"stargazers_count":123}`) when that external call matters. Do not mock the component behavior being verified.

## Cleanup

Kill only the server this run started:

```bash
kill "$(cat "$PIDFILE")"
rm "$PIDFILE"
```

Optionally verify the port is free:

```bash
! lsof -nP -iTCP:"$PORT" -sTCP:LISTEN >/dev/null
```

Never kill by process name (`pkill vp`, `pkill node`, and similar are forbidden): other sessions may own those processes. Keep `$EVIDENCE` and the dev server log; remove only scratch state such as the pidfile or temporary routes you added solely for verification.

## Helpers

Both helpers are executable and run from the repo root:

- `.agents/skills/verify-uilab/helpers/doctor.mjs <url> [--pidfile <file>]` — read-only instance health check.
- `.agents/skills/verify-uilab/helpers/capture-page.mjs --url <url> [--out <dir>] [--name <name>] [--selector <css>] [--expect-clean]` — browser screenshot plus console/page-error transcript.
