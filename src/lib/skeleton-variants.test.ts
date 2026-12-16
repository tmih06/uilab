import { readFileSync } from "node:fs";
import { describe, expect, test } from "vite-plus/test";
import React from "react";
import { renderToString } from "react-dom/server";
import { catalog } from "./catalog.ts";

const skeletonEntries = catalog.filter(
  (entry) => entry.status === "ready" && entry.variants.includes("Skeleton"),
);

describe("skeleton variants", () => {
  test("skeleton variants are final and have docs/demo coverage", () => {
    for (const entry of skeletonEntries) {
      expect(entry.variants.at(-1), entry.slug).toBe("Skeleton");
      expect(new Set(entry.variants).size, entry.slug).toBe(entry.variants.length);

      const demo = readFileSync(`registry/${entry.slug}/demo.tsx`, "utf8");
      expect(demo, entry.slug).toMatch(/variant\s*={2,3}\s*["']Skeleton["']/);

      const docs = readFileSync(`registry/${entry.slug}/docs.ts`, "utf8");
      expect(docs, entry.slug).toMatch(/name:\s*["']loading["']/);

      const source = readFileSync(`registry/${entry.slug}/${entry.slug}.tsx`, "utf8");
      expect(source, entry.slug).toContain("@/components/ui/loading-skeleton");
      expect(source, entry.slug).toContain("SkeletonScaffold");
    }
  });

  for (const entry of skeletonEntries) {
    test(`${entry.slug} server-renders an accessible deterministic skeleton`, async () => {
      const module = await import(`../../registry/${entry.slug}/demo.tsx`);
      // Registry demos are plain function components; the render below is the check.
      const Demo: React.ComponentType<{
        variant?: string;
        autoplay?: boolean;
      }> = module.default;
      const render = () =>
        renderToString(
          React.createElement(Demo, { variant: "Skeleton", autoplay: false }),
        );
      const html = render();

      expect(html).toBe(render());
      expect(html.match(/role="status"/g)).toHaveLength(1);
      expect(html).toMatch(
        /role="status"[^>]*><span class="sr-only">[^<]+<\/span><div aria-hidden="true" class="contents">/,
      );
      expect(html).toContain("animate-pulse");
    });
  }
});
