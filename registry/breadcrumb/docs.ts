import type { ComponentDocs } from "@/lib/docs/types";

export const docs: ComponentDocs = {
  usage: `import { Breadcrumb } from "@/components/ui/breadcrumb";

<Breadcrumb
  items={[
    { href: "/docs", label: "Documentation" },
    { href: "/docs/components", label: "Components" },
    { href: "/docs/components/navigation", label: "Navigation" },
  ]}
/>

// Use a different visual separator and translate the navigation landmark.
<Breadcrumb
  separator="›"
  labels={{ navigation: "Navigation path" }}
  items={crumbs}
/>`,
  props: [
    {
      name: "items",
      type: "BreadcrumbItem[]",
      required: true,
      description:
        "Path segments in order. Every segment before the last is a link; the last is plain text marked as the current page. An empty list renders nothing.",
    },
    {
      name: "separator",
      type: "ReactNode",
      default: '"/"',
      description:
        "Visual separator between segments. It is hidden from assistive technology because the ordered list already carries the order.",
    },
    {
      name: "labels",
      type: "Partial<BreadcrumbLabels>",
      description:
        "Your own UI strings, for translating. labels.navigation names the navigation landmark.",
    },
    {
      name: "className",
      type: "string",
      description: "Extra classes for the nav element.",
    },
  ],
  types: `type BreadcrumbItem = { href: string; label: string };
type BreadcrumbLabels = { navigation: string };`,
};
