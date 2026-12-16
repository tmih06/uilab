import type { Control, PlaygroundValues } from "@/lib/playground";
import { jsxAttribute } from "@/lib/playground";

const text = (values: PlaygroundValues, key: string) => {
  const value = values[key];
  return typeof value === "string" ? value : "";
};

export const controls: ReadonlyArray<Control> = [
  {
    key: "value",
    label: "Value",
    type: "range",
    default: 52,
    min: 0,
    max: 100,
    step: 1,
  },
  {
    key: "tone",
    label: "Tone",
    type: "select",
    options: ["brand", "positive", "negative", "warning", "neutral"],
    default: "brand",
    variants: ["Bars"],
  },
  {
    key: "size",
    label: "Size",
    type: "segmented",
    options: ["sm", "md", "lg"],
    default: "md",
  },
  { key: "striped", label: "Striped", type: "boolean", default: false },
  {
    key: "kind",
    label: "Kind",
    type: "segmented",
    options: ["progress", "meter"],
    default: "progress",
    variants: ["Bars"],
  },
];

export const usage = (values: PlaygroundValues, variant?: string) => {
  const value = typeof values.value === "number" ? values.value : 52;
  const size = text(values, "size") || "md";
  const striped = values.striped === true ? " striped" : "";
  if (variant === "Segmented") {
    return `<SegmentedBar
  label="Context window"${jsxAttribute("size", size)}${striped}
  max={200000}
  segments={[
    { id: "chat", label: "Conversation", value: ${value * 1000}, color: "var(--brand)" },
    { id: "files", label: "Files", value: 31400, color: "#5e5ce6" },
    { id: "tools", label: "Tools", value: 11800, color: "#bf5af2" },
  ]}
/>`;
  }
  const tone = text(values, "tone") || "brand";
  const kind = text(values, "kind") || "progress";
  return `<ProgressBar label="Upload" value={${value}}${jsxAttribute("tone", tone)}${jsxAttribute("size", size)}${jsxAttribute("kind", kind)}${striped} />`;
};
