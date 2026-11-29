import type { ComponentDocs } from "@/lib/docs/types";

export const docs: ComponentDocs = {
  usage: `import { CheckCircle } from "@phosphor-icons/react";
import { HueTag, StatusPill, Tag } from "@/components/ui/status-pill";

<StatusPill tone="positive" icon={CheckCircle}>Done</StatusPill>
<StatusPill tone="brand">Running</StatusPill>
<StatusPill mono>opus-5.5</StatusPill>
<HueTag strong seed="reusable">#reusable</HueTag>
<HueTag size="sm" seed="input">#input</HueTag>
<Tag>stdio</Tag>`,
  props: [
    {
      name: "tone",
      type: '"neutral" | "brand" | "positive" | "negative" | "warning"',
      default: '"neutral"',
      description: "Tinted background and text color. Always pair with text.",
    },
    {
      name: "size",
      type: '"sm" | "md"',
      default: '"md"',
      description: "StatusPill: 20px or 24px tall.",
    },
    { name: "icon", type: "Icon", description: "Leading Phosphor icon." },
    {
      name: "iconWeight",
      type: '"fill" | "bold"',
      default: '"fill"',
      description: "Bold for line glyphs.",
    },
    {
      name: "mono",
      type: "boolean",
      default: "false",
      description:
        "StatusPill. Mono/tabular text for neutral meta pills such as models, identifiers and counts.",
    },
    {
      name: "HueTag.seed",
      type: "string",
      description:
        "String hashed to a stable 0–359 hue. Defaults to the text child without a leading #.",
    },
    {
      name: "HueTag.strong",
      type: "boolean",
      default: "false",
      description:
        "Heavier tint for reuse tiers and categories, in both light and dark themes.",
    },
    {
      name: "HueTag.size",
      type: '"sm" | "md"',
      default: '"md"',
      description: "20px or 24px tall; className can restyle or resize further.",
    },
  ],
};
