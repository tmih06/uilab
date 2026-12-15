import { describe, expect, test } from "vite-plus/test";
import {
  fallbackSnippet,
  pgBoolean,
  pgNumber,
  pgText,
  playgroundDefaults,
} from "./playground";
import type { Control } from "./playground";
import { getPlayground } from "@/components/docs/playground-registry";

const controls: ReadonlyArray<Control> = [
  {
    key: "tone",
    label: "Tone",
    type: "select",
    options: ["brand", "positive"],
    default: "brand",
  },
  { key: "striped", label: "Striped", type: "boolean", default: false },
  { key: "value", label: "Value", type: "range", default: 40, min: 0, max: 100 },
];

describe("playground values", () => {
  test("defaults come from the controls", () => {
    expect(playgroundDefaults(controls)).toEqual({
      tone: "brand",
      striped: false,
      value: 40,
    });
  });

  test("typed readers fall back when a value is absent or mistyped", () => {
    expect(pgText(undefined, "tone", "brand")).toBe("brand");
    expect(pgText({ tone: "positive" }, "tone", "brand")).toBe("positive");
    expect(pgBoolean({ striped: true }, "striped", false)).toBe(true);
    expect(pgNumber({ value: "40" }, "value", 40)).toBe(40);
  });

  test("the fallback snippet lists only changed values", () => {
    expect(fallbackSnippet(controls, playgroundDefaults(controls))).toContain(
      "Playground defaults",
    );
    const snippet = fallbackSnippet(controls, {
      tone: "positive",
      striped: false,
      value: 40,
    });
    expect(snippet).toContain('tone: "positive"');
    expect(snippet).not.toContain("striped");
  });

  test("wave-one components ship playground modules", () => {
    for (const slug of [
      "field",
      "action-button",
      "status-pill",
      "progress-bar",
      "segmented-control",
      "choice-controls",
      "text-field",
      "text-morph",
      "surface",
    ]) {
      const module = getPlayground(slug);
      expect(module, slug).toBeDefined();
      expect(module?.controls.length, slug).toBeGreaterThan(0);
      const values = playgroundDefaults(module?.controls ?? []);
      expect(module?.usage?.(values), slug).toContain("<");
    }
  });
});
