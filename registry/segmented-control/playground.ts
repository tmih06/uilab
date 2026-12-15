import type { Control, PlaygroundValues } from "@/lib/playground";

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
  },
];

export const usage = (values: PlaygroundValues) => {
  const selected = text(values, "selected") || "plan";
  const size = text(values, "size") || "sm";
  const actDisabled = values.actDisabled === true ? ", disabled: true" : "";
  return `<Segmented
  label="Mode"
  size="${size}"
  value="${selected}"
  options={[
    { value: "ask", label: "Ask" },
    { value: "plan", label: "Plan" },
    { value: "act", label: "Act"${actDisabled} },
  ]}
/>`;
};
