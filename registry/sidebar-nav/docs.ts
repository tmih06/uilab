import type { ComponentDocs } from "@/lib/docs/types";

export const docs: ComponentDocs = {
  usage: `import { SidebarNav } from "@/components/ui/sidebar-nav";

<SidebarNav
  groups={[{ id: "start", title: "Getting started", links: [{ id: "install", href: "/docs", label: "Installation" }] }]}
  currentPath={pathname}
  storageKey="docs-sidebar"
/>`,
  props: [
    {
      name: "groups",
      type: "SidebarNavGroup[]",
      required: true,
      description: "Collapsible sections and their links; count and badges are optional.",
    },
    {
      name: "currentPath",
      type: "string",
      required: true,
      description: "Marks the active link and initially opens its group.",
    },
    {
      name: "storageKey",
      type: "string",
      description:
        "Persists collapsed groups in localStorage; omitted means unpersisted.",
    },
    {
      name: "onNavigate",
      type: "() => void",
      description: "Called when a link is chosen, e.g. to close a sheet.",
    },
  ],
};
