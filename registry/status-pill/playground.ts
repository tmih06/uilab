import type { Control, PlaygroundValues } from "@/lib/playground";
import { jsxAttribute, jsxChild } from "@/lib/playground";

const text = (values: PlaygroundValues, key: string) => {
  const value = values[key];
  return typeof value === "string" ? value : "";
};

export const controls: ReadonlyArray<Control> = [
  {
    key: "text",
    label: "Text",
    type: "text",
    default: "",
    description: "Empty keeps the demo text.",
    group: "Content",
  },
  {
    key: "icon",
    label: "Icon",
    type: "select",
    options: ["none", "check", "clock", "warning", "x"],
    default: "check",
    group: "Content",
  },
  {
    key: "tone",
    label: "Tone",
    type: "select",
    options: ["neutral", "brand", "positive", "negative", "warning"],
    default: "positive",
    group: "Style",
  },
  {
    key: "size",
    label: "Size",
    type: "segmented",
    options: ["sm", "md"],
    default: "md",
    group: "Style",
  },
  { key: "mono", label: "Mono", type: "boolean", default: false, group: "Style" },
];

const iconName = (key: string) =>
  key === "check"
    ? "CheckCircle"
    : key === "clock"
      ? "Clock"
      : key === "warning"
        ? "Warning"
        : key === "x"
          ? "XCircle"
          : "";

export const usage = (values: PlaygroundValues) => {
  const tone = text(values, "tone") || "positive";
  const size = text(values, "size") || "md";
  const label = text(values, "text") || "Done";
  const icon = iconName(text(values, "icon"));
  const iconProp = icon ? ` icon={${icon}}` : "";
  const mono = values.mono === true ? " mono" : "";
  return `<StatusPill${jsxAttribute("tone", tone)}${jsxAttribute("size", size)}${iconProp}${mono}>
  ${jsxChild(label)}
</StatusPill>`;
};
