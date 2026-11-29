import type { ComponentDocs } from "@/lib/docs/types";

export const docs: ComponentDocs = {
  usage: `import { CommandDialog, SearchTrigger } from "@/components/ui/command-palette";

<SearchTrigger onClick={() => setOpen(true)} />
<CommandDialog
  open={open}
  onOpenChange={setOpen}
  groups={[{ id: "docs", label: "Docs", items: [{ value: "/docs", label: "Installation" }] }]}
  onAction={(href) => navigate(href)}
/>`,
  props: [
    {
      name: "SearchTrigger",
      type: "button props + label/placeholder/shortcut",
      description: "Search-shaped opening button with a platform-aware key hint.",
    },
    {
      name: "CommandPalette.groups",
      type: "CommandPaletteGroup[]",
      required: true,
      description: "Grouped actions; items support icons, keywords and disabled state.",
    },
    {
      name: "CommandPalette.onAction",
      type: "(value) => void",
      required: true,
      description: "Runs when an item is chosen.",
    },
    {
      name: "CommandDialog.open",
      type: "boolean",
      required: true,
      description: "Controlled dialog open state.",
    },
    {
      name: "labels",
      type: "Partial<CommandPaletteLabels>",
      description: "Overrides search label, placeholder and empty text.",
    },
  ],
};
