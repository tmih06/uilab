import { readFileSync } from "node:fs";
import { describe, expect, test } from "vite-plus/test";
import { catalog } from "../catalog.ts";
import { walkthroughs } from "./scripts.ts";

const ready = catalog.filter((entry) => entry.status === "ready");

describe("walkthroughs", () => {
  for (const entry of ready) {
    test(`${entry.slug} can be played`, () => {
      // Either the demo runs a sequence of its own when `autoplay` is on, or a
      // script in scripts.ts drives it.
      const demo = readFileSync(`registry/${entry.slug}/demo.tsx`, "utf8");
      const scripted = (walkthroughs[entry.slug] ?? []).length > 0;
      const selfPlaying = /useMockRun|autoplay/.test(demo);
      expect(scripted || selfPlaying, entry.slug).toBe(true);
    });
  }

  test("scripts name components that exist", () => {
    const slugs = new Set(ready.map((entry) => entry.slug));
    for (const key of Object.keys(walkthroughs)) {
      const [slug, variant] = key.split(":");
      expect(slugs.has(slug), key).toBe(true);
      if (variant) {
        const entry = ready.find((e) => e.slug === slug);
        expect(entry?.variants, key).toContain(variant);
      }
    }
  });

  test("every step does something", () => {
    for (const [key, steps] of Object.entries(walkthroughs)) {
      expect(steps.length, key).toBeGreaterThan(0);
      for (const step of steps) {
        const verbs = [
          "wait",
          "hover",
          "click",
          "context",
          "type",
          "key",
          "scroll",
          "run",
        ].filter((verb) => verb in step);
        expect(verbs, `${key}: ${JSON.stringify(step)}`).toHaveLength(1);
      }
    }
  });

  test("scripts do not write to the clipboard", () => {
    for (const [key, steps] of Object.entries(walkthroughs)) {
      for (const step of steps) {
        if ("click" in step && typeof step.click === "object") {
          expect(step.click.text?.startsWith("Copy"), key).not.toBe(true);
        }
      }
    }
  });
});
