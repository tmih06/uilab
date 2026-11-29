import { ComponentBrowser } from "@/components/site/component-browser";
import { Badge, DocsPage } from "@/components/site/docs-page";
import { catalog } from "@/lib/catalog";
import {
  componentCatalogDescription,
  componentListNode,
  JsonLd,
  pageSchemaNodes,
} from "@/lib/seo";

const description = componentCatalogDescription(catalog.length);
const listNode = componentListNode(catalog);
const listId = typeof listNode["@id"] === "string" ? listNode["@id"] : undefined;
const structured = pageSchemaNodes({
  path: "/components",
  type: "CollectionPage",
  name: "Components",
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
        eyebrow="Lab"
        title="Components"
        description={description}
        breadcrumbs={[
          { href: "/", name: "Home" },
          { href: "/components", name: "Components" },
        ]}
        meta={<Badge>{catalog.length} components</Badge>}
        next={{ href: "/docs/installation", name: "Installation" }}
      >
        <ComponentBrowser
          entries={catalog}
          gridClassName="sm:grid-cols-2 xl:grid-cols-3"
        />
      </DocsPage>
    </>
  );
}
