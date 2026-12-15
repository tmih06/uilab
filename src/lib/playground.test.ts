import { describe, expect, test } from "vite-plus/test";
import {
  controlApplies,
  fallbackSnippet,
  jsxAttribute,
  jsxChild,
  pgBoolean,
  pgNumber,
  pgText,
  playgroundDefaults,
  visibleControls,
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

  test("snippet attributes escape quotes, tags, braces and newlines", () => {
    expect(jsxAttribute("label", "Agent name")).toBe(' label="Agent name"');
    expect(jsxAttribute("label", 'Say "hi" <b>x</b>')).toBe(
      String.raw` label={"Say \"hi\" <b>x</b>"}`,
    );
    expect(jsxAttribute("label", "a {b} & c\nd")).toBe(
      String.raw` label={"a {b} & c\nd"}`,
    );
    expect(jsxChild("Approve")).toBe("Approve");
    expect(jsxChild('Say "hi"')).toBe('Say "hi"');
    expect(jsxChild("<b>x</b>")).toBe('{"<b>x</b>"}');
    expect(jsxChild("{draft}")).toBe('{"{draft}"}');
    expect(jsxChild("line one\nline two")).toBe(String.raw`{"line one\nline two"}`);
  });

  test("controls can declare the variants they apply to", () => {
    const scoped: ReadonlyArray<Control> = [
      ...controls,
      {
        key: "size",
        label: "Size",
        type: "segmented",
        options: ["sm", "md"],
        default: "md",
        variants: ["Bars"],
      },
    ];
    expect(controlApplies(scoped[3], "Bars")).toBe(true);
    expect(controlApplies(scoped[3], "Segmented")).toBe(false);
    expect(controlApplies(scoped[0], "Segmented")).toBe(true);
    expect(visibleControls(scoped, "Segmented").map((c) => c.key)).toEqual([
      "tone",
      "striped",
      "value",
    ]);
    const snippet = fallbackSnippet(
      scoped,
      { tone: "brand", striped: false, value: 40, size: "sm" },
      "Segmented",
    );
    expect(snippet).toContain("Playground defaults");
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

  test("usage builders stay truthful to the variant they describe", () => {
    const field = getPlayground("field");
    const fieldValues = playgroundDefaults(field?.controls ?? []);
    expect(field?.usage?.(fieldValues, "Bricks")).not.toContain("<Field");
    expect(field?.usage?.({ ...fieldValues, label: 'Say "hi" <b>x</b>' })).toContain(
      String.raw`label={"Say \"hi\" <b>x</b>"}`,
    );

    const progress = getPlayground("progress-bar");
    const progressValues = playgroundDefaults(progress?.controls ?? []);
    const segmented = progress?.usage?.(progressValues, "Segmented") ?? "";
    expect(segmented).toContain("SegmentedBar");
    expect(segmented).not.toContain("tone=");
    expect(segmented).not.toContain("kind=");

    const segmentedControl = getPlayground("segmented-control");
    const segmentedValues = playgroundDefaults(segmentedControl?.controls ?? []);
    expect(segmentedControl?.usage?.(segmentedValues, "Sizes")).not.toContain(
      'value="plan"',
    );

    const surface = getPlayground("surface");
    const surfaceValues = playgroundDefaults(surface?.controls ?? []);
    expect(surface?.usage?.(surfaceValues, "Headers")).not.toContain("<Inset");
    expect(surface?.usage?.({ ...surfaceValues, title: 'A "quoted" title' })).toContain(
      String.raw`title={"A \"quoted\" title"}`,
    );

    const textField = getPlayground("text-field");
    const textFieldValues = playgroundDefaults(textField?.controls ?? []);
    expect(textField?.usage?.(textFieldValues)).toContain('label="Agent name"');
    expect(textField?.usage?.(textFieldValues, "States")).toContain('label="API key"');

    const morph = getPlayground("text-morph");
    const morphValues = playgroundDefaults(morph?.controls ?? []);
    expect(morph?.usage?.(morphValues, "Text")).not.toContain("format=");
    expect(morph?.usage?.(morphValues, "Currency")).toContain("format=");
  });
});
