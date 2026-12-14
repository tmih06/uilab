import { describe, expect, test } from "vite-plus/test";
import { catalog, componentTags, getEntry, getTag } from "./catalog.ts";
import { filterSearch, matchesFilter, parseFilter } from "./catalog-filter.ts";

describe("catalog tags", () => {
  test("every entry has unique tags and exactly one reuse tag", () => {
    const known = new Set(componentTags.map((tag) => tag.id));
    for (const entry of catalog) {
      expect(entry.tags.length, entry.slug).toBeGreaterThan(0);
      expect(new Set(entry.tags).size, entry.slug).toBe(entry.tags.length);
      for (const id of entry.tags) {
        expect(known.has(id), `${entry.slug}: ${id}`).toBe(true);
      }
      expect(
        entry.tags.filter((id) => getTag(id).group === "reuse").length,
        entry.slug,
      ).toBe(1);
    }
  });

  test("the reuse tier and category narrow together", () => {
    const actionMenu = getEntry("action-menu");
    if (!actionMenu) {
      throw new Error("fixture entry is missing");
    }

    expect(matchesFilter(actionMenu, {})).toBe(true);
    expect(matchesFilter(actionMenu, { reuse: "reusable" })).toBe(true);
    expect(matchesFilter(actionMenu, { reuse: "ai" })).toBe(false);
    expect(matchesFilter(actionMenu, { reuse: "reusable", category: "usage" })).toBe(
      false,
    );
  });

  test("filters round-trip through the query string", () => {
    const search = filterSearch({ reuse: "ai", category: "tools" }, "?ref=x&reuse=nope");
    expect(search).toBe("?ref=x&reuse=ai&category=tools");
    expect(parseFilter(search)).toEqual({ reuse: "ai", category: "tools" });
  });

  test("unknown values and a category without a reuse tier are ignored", () => {
    expect(parseFilter("?reuse=nope&category=tools")).toEqual({});
  });
});
