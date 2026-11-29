import type { ComponentDocs } from "@/lib/docs/types";

export const docs: ComponentDocs = {
  usage: `import { LinkPills } from "@/components/ui/link-pills";

<LinkPills
  label="Reuse"
  activeKey={filter}
  onValueChange={setFilter}
  items={[
    { key: "all", href: "/", label: "All", count: 81 },
    { key: "ai", href: "/?reuse=ai", label: "AI product", count: 34 },
  ]}
/>`,
  props: [
    {
      name: "label",
      type: "string",
      required: true,
      description: "Accessible navigation label.",
    },
    {
      name: "items",
      type: "LinkPillItem[]",
      required: true,
      description: "Anchor items with key, href, label and optional count/title.",
    },
    {
      name: "activeKey",
      type: "string",
      required: true,
      description: "Key of the current item.",
    },
    {
      name: "onValueChange",
      type: "(key, details) => void",
      description:
        "Called for unmodified left clicks; keyboard details report keyboard activation.",
    },
  ],
};
