import type { ComponentDocs } from "@/lib/docs/types";

export const docs: ComponentDocs = {
  usage: `import { TextMorph } from "@/components/ui/text-morph";

<TextMorph value={saved ? "Saved" : "Saving"} />
<TextMorph value={used} className="font-mono text-2xl" />
<TextMorph value={cost} format={(n) => \`$\${n.toFixed(2)}\`} />`,
  props: [
    {
      name: "value",
      type: "string | number",
      description:
        "The text on screen. Numbers are formatted with the active locale unless format is given.",
    },
    {
      name: "format",
      type: "(value: number) => string",
      description: "Custom number formatting, for units or compact notation.",
    },
    {
      name: "locale",
      type: "string",
      description:
        "Overrides the nearest I18nProvider locale for number formatting and text segmentation.",
    },
    {
      name: "plugins",
      type: "TorphPlugin[]",
      description: "Optional torph plugins. Reduced motion is respected automatically.",
    },
  ],
};
