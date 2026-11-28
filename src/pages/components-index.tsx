import { ComponentCard } from "@/components/site/component-card";
import { Badge, DocsPage, DocsSection } from "@/components/site/docs-page";
import { catalog, entriesByCategory } from "@/lib/catalog";
import {
  componentCatalogDescription,
  componentListNode,
  JsonLd,
  pageSchemaNodes,
} from "@/lib/seo";

const groups = entriesByCategory();
const description = componentCatalogDescription(catalog.length);
const listNode = componentListNode(catalog);
const listId = typeof listNode["@id"] === "string" ? listNode["@id"] : undefined;
const structured = pageSchemaNodes({
  path: "/components",
  type: "CollectionPage",
  name: "AI chat and agent UI components for React",
  description,
  breadcrumbs: [
    { name: "Home", path: "/" },
    { name: "Components", path: "/components" },
  ],
  mainEntity: listId,
  extra: [listNode],
});

export function ComponentsIndexPage() {
  return (
    <>
      <JsonLd data={structured} />
      <DocsPage
        eyebrow="Components"
        title="The UI layer for agent products"
        description={description}
        breadcrumbs={[
          { href: "/", name: "Home" },
          { href: "/components", name: "Components" },
        ]}
        meta={
          <>
            <Badge>{catalog.length} components</Badge>
            <Badge>MIT</Badge>
            <Badge>shadcn registry</Badge>
          </>
        }
        toc={groups.map((group) => ({ id: group.id, title: group.name }))}
        next={{ href: "/docs/installation", name: "Installation" }}
      >
        {groups.map((group) => (
          <DocsSection key={group.id} id={group.id} title={group.name}>
            <ul className="grid gap-4 sm:grid-cols-2">
              {group.entries.map((entry) => (
                <ComponentCard key={entry.slug} entry={entry} />
              ))}
            </ul>
          </DocsSection>
        ))}
      </DocsPage>
    </>
  );
}
