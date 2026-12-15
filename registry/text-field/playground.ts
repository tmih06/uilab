import type { Control, PlaygroundValues } from "@/lib/playground";

const text = (values: PlaygroundValues, key: string) => {
  const value = values[key];
  return typeof value === "string" ? value : "";
};

export const controls: ReadonlyArray<Control> = [
  {
    key: "label",
    label: "Label",
    type: "text",
    default: "",
    description: "Empty keeps the demo label.",
  },
  {
    key: "placeholder",
    label: "Placeholder",
    type: "text",
    default: "",
    description: "Empty keeps the demo placeholder.",
  },
  { key: "description", label: "Description", type: "text", default: "" },
  { key: "error", label: "Error", type: "text", default: "" },
  { key: "disabled", label: "Disabled", type: "boolean", default: false },
];

export const usage = (values: PlaygroundValues) => {
  const label = text(values, "label");
  const placeholder = text(values, "placeholder");
  const description = text(values, "description");
  const error = text(values, "error");
  const disabled = values.disabled === true ? " disabled" : "";
  const props = [
    label ? `label="${label}"` : "",
    placeholder ? `placeholder="${placeholder}"` : "",
    description ? `description="${description}"` : "",
    error ? `error="${error}"` : "",
  ]
    .filter(Boolean)
    .join(" ");
  return `<TextField${props ? ` ${props}` : ""}${disabled} />`;
};
