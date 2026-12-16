import type { Control, PlaygroundValues } from "@/lib/playground";
import { jsxAttribute } from "@/lib/playground";

export const controls: ReadonlyArray<Control> = [
  {
    key: "amount",
    label: "Amount",
    type: "range",
    default: 125.2,
    min: 0,
    max: 5000,
    step: 0.25,
    description: "Shown in the Currency variant.",
    variants: ["Currency"],
    prop: {
      target: "TextMorph",
      name: "value",
      kind: "number",
      managedByDemo: true,
    },
  },
  {
    key: "text",
    label: "Text",
    type: "text",
    default: "",
    description: "Shown in the Text variant. Empty keeps the status cycle.",
    variants: ["Text"],
  },
];

export const usage = (values: PlaygroundValues, variant?: string) => {
  if (variant === "Currency") {
    const amount = typeof values.amount === "number" ? values.amount : 125.2;
    return `<TextMorph value={${amount.toFixed(2)}} format={(n) => \`$\${n.toFixed(2)}\`} />`;
  }
  const textValue = typeof values.text === "string" ? values.text : "";
  return `<TextMorph${jsxAttribute("value", textValue || "Saving draft")} />`;
};
