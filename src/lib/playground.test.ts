import { describe, expect, test } from "vite-plus/test";
import {
  PREVIEW_TAB_ID,
  USAGE_TAB_ID,
  controlApplies,
  controlTabs,
  fallbackSnippet,
  jsxAttribute,
  jsxChild,
  parseStoredSnap,
  pgBoolean,
  pgNumber,
  pgText,
  playgroundDefaults,
  resolveTabId,
  tabIdForGroup,
  visibleControls,
} from "./playground";
import type { Control } from "./playground";
import { getPlayground } from "@/components/docs/playground-registry";

const labels = (slug: string) =>
  controlTabs(visibleControls(getPlayground(slug)?.controls ?? [])).map(
    (tab) => tab.label,
  );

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

describe("parseStoredSnap", () => {
  test("reads stored snaps directly and legacy open/closed back-compatibly", () => {
    expect(parseStoredSnap("tall")).toBe("tall");
    expect(parseStoredSnap("half")).toBe("half");
    expect(parseStoredSnap("peek")).toBe("peek");
    expect(parseStoredSnap("closed")).toBe("peek");
    expect(parseStoredSnap("open")).toBe("half");
    expect(parseStoredSnap(null)).toBe("half");
    expect(parseStoredSnap(undefined)).toBe("half");
    expect(parseStoredSnap("junk")).toBe("half");
  });
});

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

  test("controls group into tabs by their group, defaulting to Component", () => {
    expect(controlTabs(controls).map((tab) => tab.id)).toEqual(["component"]);
    expect(controlTabs(controls)[0].label).toBe("Component");

    const grouped: ReadonlyArray<Control> = [
      { key: "a", label: "A", type: "boolean", default: false, group: "Content" },
      { key: "b", label: "B", type: "boolean", default: false, group: "Style" },
      { key: "c", label: "C", type: "boolean", default: false, group: "Content" },
      { key: "d", label: "D", type: "boolean", default: false },
    ];
    const tabs = controlTabs(grouped);
    expect(tabs.map((tab) => tab.label)).toEqual(["Content", "Style", "Component"]);
    expect(tabs.map((tab) => tab.controls.map((control) => control.key))).toEqual([
      ["a", "c"],
      ["b"],
      ["d"],
    ]);
    expect(tabIdForGroup("Header Style")).toBe("header-style");
    expect(tabIdForGroup("  ")).toBe("component");
  });

  test("the reserved Theme, Preview and Usage groups fall back to Component", () => {
    const tabs = controlTabs([
      { key: "a", label: "A", type: "boolean", default: false, group: "Preview" },
      { key: "b", label: "B", type: "boolean", default: false, group: "usage" },
      { key: "c", label: "C", type: "boolean", default: false, group: "Theme" },
    ]);
    expect(tabs.map((tab) => tab.id)).toEqual(["component"]);
    expect(tabs[0].controls.map((control) => control.key)).toEqual(["a", "b", "c"]);
  });

  test("a stored tab resolves only when it exists on this component", () => {
    const ids = ["content", PREVIEW_TAB_ID, USAGE_TAB_ID];
    expect(resolveTabId("usage", ids)).toBe("usage");
    expect(resolveTabId("state", ids)).toBe("content");
    expect(resolveTabId(null, ids)).toBe("content");
    expect(resolveTabId(undefined, ids)).toBe("content");
  });

  test("shipped playground modules group into sub-tabs without collisions", () => {
    for (const slug of [
      "action-button",
      "field",
      "status-pill",
      "progress-bar",
      "segmented-control",
      "choice-controls",
      "text-field",
      "text-morph",
      "surface",
    ]) {
      const module = getPlayground(slug);
      const tabs = controlTabs(visibleControls(module?.controls ?? []));
      const ids = tabs.map((tab) => tab.id);
      expect(new Set(ids).size, slug).toBe(ids.length);
      expect(ids, slug).not.toContain(PREVIEW_TAB_ID);
      expect(ids, slug).not.toContain(USAGE_TAB_ID);
    }
    expect(labels("action-button")).toEqual(["Content", "Look", "State", "Layout"]);
    expect(labels("text-field")).toEqual(["Content", "State"]);
    expect(labels("text-morph")).toEqual(["Component"]);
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
