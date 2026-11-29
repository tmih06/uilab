import type { ComponentDocs } from "@/lib/docs/types";

export const docs: ComponentDocs = {
  usage: `import { SidebarNav } from "@/components/ui/sidebar-nav";

<SidebarNav
  label="Documentation"
  groups={sections.map((section) => ({
    id: section.id,
    title: section.name,
    count: section.pages.length,
    links: section.pages.map((page) => ({
      id: page.slug,
      href: \`/docs/\${page.slug}\`,
      label: page.name,
      badge: page.planned ? "Soon" : undefined,
    })),
  }))}
  currentPath={pathname}
  storageKey="docs-sidebar"
  onNavigate={() => setSheetOpen(false)}
/>`,
  props: [
    {
      name: "groups",
      type: "SidebarNavGroup[]",
      required: true,
      description:
        "Sections in order. Each has an id, a title, an optional count after the title and its links.",
    },
    {
      name: "currentPath",
      type: "string",
      required: true,
      description:
        'Marks the matching link with aria-current="page" and a raised background. Its group opens even when persisted collapsed; closing it is remembered until the next navigation.',
    },
    {
      name: "label",
      type: "string",
      default: '"Documentation"',
      description: "aria-label of the navigation landmark.",
    },
    {
      name: "storageKey",
      type: "string",
      default: '"sidebar-nav:collapsed"',
      description:
        "localStorage key for the collapsed groups. Instances sharing a key stay in sync; blocked storage falls back to memory, so toggling always works.",
    },
    {
      name: "onNavigate",
      type: "() => void",
      description:
        "Runs when a link is pressed, e.g. to close the sheet holding the nav.",
    },
    {
      name: "labels",
      type: "Partial<SidebarNavLabels>",
      description:
        "Screen-reader strings: count formats a group's number for its aria-label.",
    },
    {
      name: "className",
      type: "string",
      description: "Merged onto the nav element.",
    },
  ],
  types: `type SidebarNavGroup = {
  id: string;
  title: ReactNode;
  count?: number;
  links: Array<SidebarNavLink>;
};

type SidebarNavLink = {
  id: string;
  href: string;
  label: ReactNode;
  badge?: string; // short pill text at the end of the row, e.g. "Soon"
};

// Links render as plain anchors; intercept their clicks
// yourself when a router should take over.`,
};
