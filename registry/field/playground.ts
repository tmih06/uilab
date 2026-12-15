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
    key: "description",
    label: "Description",
    type: "text",
    default: "",
    description: "Empty keeps the demo hint.",
  },
  { key: "error", label: "Error", type: "text", default: "" },
  { key: "disabled", label: "Disabled", type: "boolean", default: false },
  {
    key: "size",
    label: "Size",
    type: "segmented",
    options: ["sm", "md"],
    default: "md",
  },
];

export const usage = (values: PlaygroundValues) => {
  const label = text(values, "label") || "Agent name";
  const description = text(values, "description");
  const error = text(values, "error");
  const size = text(values, "size") || "md";
  const disabled = values.disabled === true ? " disabled" : "";
  return `<Field label="${label}"${description ? ` description="${description}"` : ""}${error ? ` error="${error}"` : ""}>
  {(ids) => <input {...ids} className={fieldClasses({ size: "${size}" })}${disabled} />}
</Field>`;
};
