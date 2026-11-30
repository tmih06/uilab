import type { ComponentDocs } from "@/lib/docs/types";

export const docs: ComponentDocs = {
  usage: `import { ListRow, listRowClasses } from "@/components/ui/list-row";

<ListRow href="/settings" icon={Gear} current>
  General
</ListRow>
<ListRow onClick={open} trailing={<KeyCombo keys="mod+k" />}>
  Search
</ListRow>

// On a ui-sdk item or a router link, take the look alone.
<Link href="/usage" className={listRowClasses({ shape: "pill" })}>
  Usage
</Link>`,
  props: [
    {
      name: "href",
      type: "string",
      description: "Makes the row a link; without it, a button.",
    },
    {
      name: "shape",
      type: '"row" | "pill"',
      default: '"row"',
      description: "Menu row or navigation pill.",
    },
    {
      name: "current",
      type: "boolean",
      description: "Highlights the row and sets aria-current.",
    },
    { name: "icon", type: "Icon", description: "Leading Phosphor icon." },
    {
      name: "trailing",
      type: "ReactNode",
      description: "End side: a count, shortcut or badge.",
    },
    {
      name: "listRowClasses",
      type: '(options?: { shape?: "row" | "pill"; current?: boolean; item?: boolean }) => string',
      description:
        "The row look, for any other element. `item` is for a menu or select choice.",
    },
  ],
};
