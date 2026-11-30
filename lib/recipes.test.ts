import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, test } from "vite-plus/test";

/*
 * Keeps every component built from the shared bricks and recipes, so a look
 * is changed in one place.
 */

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
    expect(slugs.flatMap(broken)).toEqual([]);
  });
});
