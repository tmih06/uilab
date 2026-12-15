import type { Control, PlaygroundValues } from "@/lib/playground";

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
  },
];

export const usage = (values: PlaygroundValues) => {
  const value = typeof values.value === "number" ? values.value : 52;
  const tone = text(values, "tone") || "brand";
  const size = text(values, "size") || "md";
  const kind = text(values, "kind") || "progress";
  const striped = values.striped === true ? " striped" : "";
  return `<ProgressBar label="Upload" value={${value}} tone="${tone}" size="${size}" kind="${kind}"${striped} />`;
};
