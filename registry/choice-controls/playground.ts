import type { Control, PlaygroundValues } from "@/lib/playground";

export const controls: ReadonlyArray<Control> = [
  { key: "switchChecked", label: "Switch on", type: "boolean", default: false },
  { key: "switchDisabled", label: "Switch disabled", type: "boolean", default: false },
  {
    key: "checkboxState",
    label: "Checkbox state",
    type: "select",
    options: ["unchecked", "checked", "mixed"],
    default: "unchecked",
  },
  {
    key: "radioValue",
    label: "Radio value",
    type: "segmented",
    options: ["low", "medium", "high"],
    default: "medium",
  },
];

export const usage = (values: PlaygroundValues, variant?: string) => {
  const on = values.switchChecked === true;
  const switchDisabled = values.switchDisabled === true ? " disabled" : "";
  const state =
    typeof values.checkboxState === "string" ? values.checkboxState : "unchecked";
  const checked =
    state === "mixed" ? ' checked="mixed"' : state === "checked" ? " checked" : "";
  const radio = typeof values.radioValue === "string" ? values.radioValue : "medium";
  if (variant === "Controls") {
    const size = radio === "low" ? "s" : radio === "high" ? "l" : "m";
    return `<Switch aria-label="Off" checked={${on}}${switchDisabled} />
<Checkbox aria-label="Unchecked"${checked} />
<RadioGroup label="Size" value="${size}" />`;
  }
  return `<Switch label="Web search" checked={${on}}${switchDisabled} />
<Checkbox label="Remember this choice"${checked} />
<RadioGroup label="Reasoning effort" value="${radio}" />`;
};
