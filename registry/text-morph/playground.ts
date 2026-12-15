import type { Control, PlaygroundValues } from "@/lib/playground";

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
  },
  {
    key: "text",
    label: "Text",
    type: "text",
    default: "",
    description: "Shown in the Text variant. Empty keeps the status cycle.",
  },
];

export const usage = (values: PlaygroundValues) => {
  const amount = typeof values.amount === "number" ? values.amount : 125.2;
  const textValue = typeof values.text === "string" ? values.text : "";
  const lines = [
    `<TextMorph value={${amount.toFixed(2)}} format={(n) => \`$\${n.toFixed(2)}\`} />`,
  ];
  if (textValue) {
    lines.push(`<TextMorph value="${textValue}" />`);
  }
  return lines.join("\n");
};
