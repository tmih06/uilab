import type { Control, PlaygroundValues } from "@/lib/playground";
import { jsxAttribute } from "@/lib/playground";

const text = (values: PlaygroundValues, key: string) => {
  const value = values[key];
  return typeof value === "string" ? value : "";
};

export const controls: ReadonlyArray<Control> = [
  {
    key: "selected",
    label: "Selected",
    type: "select",
    options: ["ask", "plan", "act"],
    default: "plan",
    variants: ["Default"],
    prop: {
      target: "Segmented",
      name: "value",
      kind: "enum",
      managedByDemo: true,
    },
  },
  {
    key: "size",
    label: "Size",
    type: "segmented",
    options: ["sm", "md"],
    default: "sm",
  },
  {
    key: "actDisabled",
    label: "Disable the Act option",
    type: "boolean",
    default: false,
    variants: ["Default"],
  },
];

export const usage = (values: PlaygroundValues, variant?: string) => {
  const size = text(values, "size") || "sm";
  if (variant === "Sizes") {
    return `<Segmented
  label="Period"${jsxAttribute("size", size)}
  options={[
    { value: "week", label: "Week" },
    { value: "month", label: "Month" },
  ]}
/>`;
  }
  const selected = text(values, "selected") || "plan";
  const actDisabled = values.actDisabled === true ? ", disabled: true" : "";
  return `<Segmented
  label="Mode"${jsxAttribute("size", size)}${jsxAttribute("value", selected)}
  options={[
    { value: "ask", label: "Ask" },
    { value: "plan", label: "Plan" },
    { value: "act", label: "Act"${actDisabled} },
  ]}
/>`;
};
