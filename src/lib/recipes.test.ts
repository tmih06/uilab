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
  {
    use: "`floating` or `popup` from @/lib/recipes",
    find: /shadow-\[0_(?:12px_32px|16px_40px)/,
  },
  {
    use: "listRowClasses for menu and option rows",
    find: /data-highlighted:bg-tint(?!-)/,
  },
  { use: "`skeleton` or Skeleton", find: /animate-pulse rounded-lg bg-tint/ },
  {
    use: "`scrolling` from @/lib/recipes, so scrollbars match",
    find: /overflow(?:-[xy])?-(?:auto|scroll)|\[scrollbar-/,
  },
  // An input that hides its outline must show focus another way.
  {
    use: "`bareInput` or fieldClasses for a text input",
    find: /bg-transparent[^"]*outline-none[^"]*placeholder:/,
  },
  { use: "Button, FieldTrigger or ListRow", find: /<(?:motion\.)?button\b/ },
];

const slugs = readdirSync("registry", { withFileTypes: true })
  .filter((entry) => entry.isDirectory() && !sources.has(entry.name))
  .map((entry) => entry.name);

function broken(slug: string) {
  const source = readdirSync(`registry/${slug}`)
    .filter(
      (file) => /\.tsx?$/.test(file) && !/^(demo|docs|playground)\.|\.test\./.test(file),
    )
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
