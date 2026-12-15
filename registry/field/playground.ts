import type { Control, PlaygroundValues } from "@/lib/playground";
import { jsxAttribute } from "@/lib/playground";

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
    group: "Content",
    variants: ["Controls"],
  },
  {
    key: "description",
    label: "Description",
    type: "text",
    default: "",
    description: "Empty keeps the demo hint.",
    group: "Content",
    variants: ["Controls"],
  },
  {
    key: "error",
    label: "Error",
    type: "text",
    default: "",
    group: "Content",
    variants: ["Controls"],
  },
  {
    key: "size",
    label: "Size",
    type: "segmented",
    options: ["sm", "md"],
    default: "md",
    group: "Style",
    variants: ["Controls"],
  },
  {
    key: "disabled",
    label: "Disabled",
    type: "boolean",
    default: false,
    group: "State",
    variants: ["Controls"],
  },
];

export const usage = (values: PlaygroundValues, variant?: string) => {
  if (variant === "Bricks") {
    return `// Bricks composes the primitives directly — no Field props to tune.
<Shell>
  <ShellHeader title="Bricks" subtitle="One look, shared" />
  <Panel className="flex flex-col gap-3 p-4">
    <TextField aria-label="Agent name" placeholder="Agent name" />
  </Panel>
</Shell>`;
  }
  const label = text(values, "label") || "Agent name";
  const description = text(values, "description") || "Shown in traces and approvals.";
  const error = text(values, "error");
  const size = text(values, "size") || "md";
  const disabled = values.disabled === true ? " disabled" : "";
  return `<Field${jsxAttribute("label", label)}${jsxAttribute("description", description)}${error ? jsxAttribute("error", error) : ""}>
  {(ids) => <input {...ids} className={fieldClasses({ size: ${JSON.stringify(size)} })}${disabled} />}
</Field>`;
};
