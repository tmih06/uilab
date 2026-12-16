import type { Control, PlaygroundValues } from "@/lib/playground";

export const controls: ReadonlyArray<Control> = [
  {
    key: "reasoning",
    label: "Show reasoning",
    type: "boolean",
    default: true,
    group: "State",
  },
  {
    key: "model",
    label: "Regenerate model",
    type: "segmented",
    options: ["opus", "sonnet", "haiku"],
    default: "opus",
    group: "State",
  },
];

export const usage = (values: PlaygroundValues) => {
  const reasoning = values.reasoning === true;
  const model = typeof values.model === "string" ? values.model : "opus";
  return `<Menu
  groups={[
    { items: [{ type: "checkbox", label: "Show reasoning", checked: ${reasoning} }] },
    { items: [{ type: "radio", value: ${JSON.stringify(model)}, options: models }] },
  ]}
  trigger={<Button>Actions</Button>}
/>`;
};
