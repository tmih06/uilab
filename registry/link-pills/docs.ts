import type { ComponentDocs } from "@/lib/docs/types";

export const docs: ComponentDocs = {
  usage: `import { LinkPills } from "@/components/ui/link-pills";

// Filter state lives in the URL; each pill's href is that same filtered view,
// so middle clicks and ⌘-click open it in a new tab while plain clicks
// filter in place.
<LinkPills
  label="Topic"
  items={[
    { key: "all", href: "?topic=all", label: "All", count: 81 },
    { key: "ai", href: "?topic=ai", label: "AI product", count: 34, title: "Agents, chat and voice" },
    { key: "input", href: "?topic=input", label: "Input", count: 12 },
  ]}
  activeKey={topic}
  onValueChange={(key, { keyboard }) => {
    setTopic(key); // update the URL or state; the highlight slides over
  }}
/>`,
  props: [
    {
      name: "label",
      type: "string",
      required: true,
      description: "Accessible name of the navigation landmark.",
    },
    {
      name: "items",
      type: "LinkPillItem[]",
      required: true,
      description:
        "Pills in order. Each is a real anchor; rows wrap instead of scrolling.",
    },
    {
      name: "activeKey",
      type: "string",
      required: true,
      description:
        "Key of the current item; it gets aria-current and the sliding highlight. A key no item carries leaves the row without a current pill.",
    },
    {
      name: "onValueChange",
      type: "(key: string, details: { keyboard: boolean }) => void",
      description:
        "Unmodified primary clicks on an inactive pill are preventDefaulted and reported here; keyboard is true for Enter (event.detail === 0), so keyboard changes place the highlight instantly. Middle clicks and ⌘/ctrl/shift/alt clicks pass through to the href. Without this prop the pills are plain links that navigate.",
    },
    { name: "className", type: "string", description: "Extra classes for the nav." },
  ],
  types: `type LinkPillItem = {
  key: string;
  href: string;
  label: React.ReactNode;
  count?: number; // small mono number after the label
  title?: string; // native tooltip
};`,
};
