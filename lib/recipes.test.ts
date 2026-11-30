import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, test } from "vite-plus/test";

/*
 * Keeps components built from the shared bricks and recipes. A new component
 * is checked from the start. `legacy` lists the ones not yet moved over: take a
 * slug out as you move it, and never add one.
 */
const legacy = new Set([
  "agent-composer",
  "agent-question",
  "artifact-panel",
  "attachment-preview",
  "background-agents",
  "chart-card",
  "chat-thread",
  "checkpoint-timeline",
  "clause-playbook",
  "code-block",
  "command-palette",
  "conversation-list",
  "data-table",
  "date-field",
  "deploy-timeline",
  "diverging-bars",
  "eval-results",
  "file-changes",
  "json-viewer",
  "mcp-servers",
  "message-branches",
  "message-log",
  "model-picker",
  "prompt-suggestions",
  "response-feedback",
  "result-carousel",
  "run-trace",
  "slot-picker",
  "source-list",
  "streaming-message",
  "tone-rewrite",
  "tool-approval-queue",
  "tool-call-block",
  "tool-call-graph",
  "usage-summary",
]);

/** The files that define the looks themselves. */
const sources = new Set(["recipes", "motion-tokens"]);
/** The bricks that render the buttons everyone else uses. */
const buttonBricks = new Set(["action-button", "field", "list-row"]);

const rules = [
  { use: "ease-ui-out or a curve from @/lib/motion-tokens", find: /cubic-bezier\(/ },
  // Heavier opacities (/15 and up) are ink for data marks, not fills.
  {
    use: "bg-tint-faint, -soft, bg-tint or -strong",
    find: /bg-foreground\/(\[|(?:\d|1[0-2])(?!\d))/,
  },
  {
    use: "bg-surface-hover or bg-surface-focus",
    find: /color-mix\(in_oklab,var\(--surface-raised\)/,
  },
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
