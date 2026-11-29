import type { ComponentDocs } from "@/lib/docs/types";

export const docs: ComponentDocs = {
  usage: `import { TableOfContents } from "@/components/ui/table-of-contents";

const sections = [
  { id: "overview", title: "Overview" },
  { id: "usage", title: "Usage" },
  { id: "api", title: "API" },
];

// The ids belong to headings in the article, passed in document order.
<article>
  <h2 id="overview">Overview</h2>
  <h2 id="usage">Usage</h2>
  <h2 id="api">API</h2>
</article>
<aside className="sticky top-24 w-52">
  <TableOfContents items={sections} />
</aside>

<TableOfContents
  items={sections}
  labels={{ title: "In this guide", navigation: "Guide sections" }}
/>`,
  props: [
    {
      name: "items",
      type: "TocItem[]",
      required: true,
      description:
        "Section ids and titles in document order. Each id must match an element in the page; an IntersectionObserver highlights the link in the reading zone. An empty list renders nothing.",
    },
    {
      name: "labels",
      type: "Partial<TableOfContentsLabels>",
      description:
        'Your own UI strings, for translating: the visible "On this page" title and optionally a different navigation landmark name. The landmark follows the title by default.',
    },
    {
      name: "className",
      type: "string",
      description: "Extra classes for the nav element.",
    },
  ],
  types: `type TocItem = { id: string; title: string };
type TableOfContentsLabels = { title: string; navigation: string };

// The scrollspy zone is fixed: rootMargin "-72px 0px -70% 0px".
// SSR deterministically marks the first item; the observer corrects it after mount.`,
};
