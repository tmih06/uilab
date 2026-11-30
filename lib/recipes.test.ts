import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, test } from "vite-plus/test";

/*
 * Keeps components built from the shared bricks and recipes. A new component
 * is checked from the start. `legacy` lists the ones not yet moved over: take a
 * slug out as you move it, and never add one.
 */
const legacy = new Set([
  "action-menu",
  "agent-avatar",
  "agent-composer",
  "agent-question",
  "agent-status",
  "artifact-panel",
  "attachment-preview",
  "background-agents",
  "chart-card",
  "chat-thread",
  "checkpoint-timeline",
  "choice-controls",
  "clause-playbook",
  "code-block",
  "command-palette",
  "confirmation-card",
  "context-window-meter",
  "conversation-list",
  "data-table",
  "date-field",
  "delivery-heatmap",
  "deploy-timeline",
  "disclosure",
  "diverging-bars",
  "dot-histogram",
  "drop-zone",
  "empty-state",
  "eval-race",
  "eval-results",
  "file-changes",
  "hex-density",
  "inbox-cleanup",
  "iso-bars",
  "json-viewer",
  "key-hint",
  "lap-timer",
  "link",
  "link-pills",
  "loading-skeleton",
  "match-field",
  "mcp-servers",
  "memory-panel",
  "message-branches",
  "message-log",
  "mirror-strips",
  "modal-sheet",
  "model-picker",
  "popover-panel",
  "progress-bar",
  "prompt-suggestions",
  "range-slider",
  "rate-limits",
  "renewal-rings",
  "response-feedback",
  "result-carousel",
  "rolling-number",
  "run-trace",
  "segmented-control",
  "select-field",
  "sidebar-nav",
  "slot-picker",
  "source-list",
  "status-pill",
  "streaming-message",
  "tab-panels",
  "table-of-contents",
  "toast-stack",
  "tone-rewrite",
  "tool-approval-queue",
  "tool-call-block",
  "tool-call-graph",
  "tooltip-hint",
  "usage-summary",
  "user-message",
  "voice-session",
]);

/** The files that define the looks themselves. */
const sources = new Set(["recipes", "motion-tokens"]);
/** The bricks that render the buttons everyone else uses. */
const buttonBricks = new Set(["action-button", "field", "list-row"]);

const rules = [
  { use: "an easing from @/lib/recipes or @/lib/motion-tokens", find: /cubic-bezier\(/ },
  { use: "`solid` or `tint` from @/lib/recipes", find: /bg-foreground\/(\[|\d)/ },
  { use: "Button, FieldTrigger or ListRow", find: /<(?:motion\.)?button\b/ },
];

const slugs = readdirSync("registry", { withFileTypes: true })
  .filter((entry) => entry.isDirectory() && !sources.has(entry.name))
  .map((entry) => entry.name);

function broken(slug: string) {
  const source = readdirSync(`registry/${slug}`)
    .filter((file) => /\.tsx?$/.test(file) && !/^(demo|docs)\.|\.test\./.test(file))
    .map((file) => readFileSync(`registry/${slug}/${file}`, "utf8"))
    .join("\n");
  return rules.flatMap((rule) => {
    const allowed = buttonBricks.has(slug) && rule.use.startsWith("Button");
    return !allowed && rule.find.test(source) ? [`${slug}: use ${rule.use}`] : [];
  });
}

describe("shared recipes", () => {
  test("components do not restate the shared looks", () => {
    expect(slugs.filter((slug) => !legacy.has(slug)).flatMap(broken)).toEqual([]);
  });

  test("the legacy list holds only components still to move", () => {
    const done = [...legacy].filter(
      (slug) => !slugs.includes(slug) || !broken(slug).length,
    );
    expect(done).toEqual([]);
  });
});
