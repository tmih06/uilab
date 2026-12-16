import type { Control, PlaygroundValues } from "@/lib/playground";
import { jsxAttribute } from "@/lib/playground";

const text = (values: PlaygroundValues, key: string) => {
  const value = values[key];
  return typeof value === "string" ? value : "";
};

export const controls: ReadonlyArray<Control> = [
  {
    key: "query",
    label: "Search query",
    type: "text",
    default: "",
    description: "Controlled text in the search field.",
    group: "Content",
    variants: ["Fields"],
    prop: {
      target: "SearchField",
      name: "value",
      kind: "string",
      managedByDemo: true,
    },
  },
  {
    key: "label",
    label: "Label",
    type: "text",
    default: "",
    description: "Empty keeps the demo label.",
    group: "Content",
  },
  {
    key: "placeholder",
    label: "Placeholder",
    type: "text",
    default: "",
    description: "Empty keeps the demo placeholder.",
    group: "Content",
  },
  {
    key: "description",
    label: "Description",
    type: "text",
    default: "",
    group: "Content",
  },
  { key: "error", label: "Error", type: "text", default: "", group: "Content" },
  {
    key: "disabled",
    label: "Disabled",
    type: "boolean",
    default: false,
    group: "State",
  },
];

export const usage = (values: PlaygroundValues, variant?: string) => {
  const states = variant === "States";
  const label = text(values, "label") || (states ? "API key" : "Agent name");
  const placeholder = text(values, "placeholder") || (states ? "" : "release-notes");
  const description =
    text(values, "description") || (states ? "" : "Shown in traces and approvals.");
  const error = text(values, "error") || (states ? "That key is too short." : "");
  const disabled = values.disabled === true ? " disabled" : "";
  const props = [
    jsxAttribute("label", label),
    placeholder ? jsxAttribute("placeholder", placeholder) : "",
    description ? jsxAttribute("description", description) : "",
    error ? jsxAttribute("error", error) : "",
  ].join("");
  return `<TextField${props}${disabled} />`;
};
