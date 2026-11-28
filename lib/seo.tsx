import type { CatalogEntry } from "@/lib/catalog";
import { siteConfig } from "@/lib/site";

export const absoluteUrl = (path = "/") => new URL(path, siteConfig.url).toString();

export type PageMetadata = {
  /** Fully formatted document and social title. */
  title: string;
  description: string;
  /** Canonical path. Screen previews deliberately point at their docs page. */
  canonicalPath?: string;
  /** Path of the generated PNG social image. */
  image?: string;
  imageAlt?: string;
  noindex?: boolean;
};

/** Title, description, canonical URL and social card for one page. */
export function pageMetadata({
  title,
  description,
  path,
  image = "/opengraph-image.png",
  imageAlt = siteConfig.name,
  noindex = false,
}: {
  title?: string;
  description: string;
  path?: string;
  image?: string;
  imageAlt?: string;
  noindex?: boolean;
}): PageMetadata {
  return {
    title: title
      ? `${title} — ${siteConfig.name}`
      : `${siteConfig.name} — ${siteConfig.tagline}`,
    description,
    canonicalPath: path,
    image,
    imageAlt,
    noindex,
  };
}

/** Search snippet title for a component: what it is, for whom, in plain words. */
export function componentTitle(entry: CatalogEntry) {
  return entry.category === "screens"
    ? `${entry.name} — AI interface screen for React`
    : `${entry.name} — React component for AI agents`;
}

/** A JSON-serializable value: the only values valid inside a JSON-LD script.
 * Object properties may be undefined; JSON.stringify drops them like absent keys. */
export type JsonValue =
  | string
  | number
  | boolean
  | null
  | Array<JsonValue>
  | { [key: string]: JsonValue | undefined };

export type SchemaNode = { [key: string]: JsonValue | undefined };

/** Stable fragment identifiers shared by every page's schema graph. */
export const schemaIds = {
  website: `${absoluteUrl("/")}#website`,
  library: `${absoluteUrl("/")}#library`,
  maintainer: `${absoluteUrl("/")}#maintainer`,
};

/** JSON-LD as script tags. Values come from our own catalog, never from users. */
export function JsonLd({ data }: { data: SchemaNode | Array<SchemaNode> }) {
  const nodes = Array.isArray(data) ? data : [data];
  return (
    <>
      {nodes.map((node, index) => {
        const id = node["@id"];
        const key = typeof id === "string" ? id : index;
        return (
          <script
            key={key}
            type="application/ld+json"
            dangerouslySetInnerHTML={{
              __html: JSON.stringify({
                "@context": "https://schema.org",
                ...node,
              }).replaceAll("<", String.raw`\u003c`),
            }}
          />
        );
      })}
    </>
  );
}

/** The person who visibly maintains the project. External identities are sameAs links. */
export function maintainerNode() {
  return {
    "@type": "Person",
    "@id": schemaIds.maintainer,
    name: siteConfig.maintainer.name,
    alternateName: siteConfig.maintainer.handle,
    url: absoluteUrl("/about"),
    jobTitle: "Project maintainer",
    sameAs: [
      siteConfig.maintainer.github,
      siteConfig.maintainer.url,
      siteConfig.maintainer.x,
    ],
  };
}

/** The component library itself, linked to its repository and maintainer. */
export function libraryNode() {
  return {
    "@type": "SoftwareSourceCode",
    "@id": schemaIds.library,
    name: siteConfig.name,
    description: siteConfig.description,
    url: absoluteUrl("/"),
    codeRepository: siteConfig.github,
    programmingLanguage: "TypeScript",
    runtimePlatform: "React",
    license: "https://opensource.org/licenses/MIT",
    isAccessibleForFree: true,
    author: { "@id": schemaIds.maintainer },
    maintainer: { "@id": schemaIds.maintainer },
  };
}

export function websiteNode() {
  return {
    "@type": "WebSite",
    "@id": schemaIds.website,
    name: siteConfig.name,
    url: absoluteUrl("/"),
    description: siteConfig.description,
    publisher: { "@id": schemaIds.maintainer },
  };
}

export type BreadcrumbInput = { name: string; path: string };

export function breadcrumbNode(path: string, items: Array<BreadcrumbInput>) {
  return {
    "@type": "BreadcrumbList",
    "@id": `${absoluteUrl(path)}#breadcrumb`,
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}

/** Baseline WebPage node. Every public indexable page receives one of these. */
export function webPageNode({
  path,
  name,
  description,
  type = "WebPage",
  mainEntity,
}: {
  path: string;
  name: string;
  description: string;
  type?: string | Array<string>;
  mainEntity?: string;
}) {
  return {
    "@type": type,
    "@id": `${absoluteUrl(path)}#webpage`,
    url: absoluteUrl(path),
    name,
    description,
    inLanguage: "en",
    isPartOf: { "@id": schemaIds.website },
    author: { "@id": schemaIds.maintainer },
    publisher: { "@id": schemaIds.maintainer },
    breadcrumb: { "@id": `${absoluteUrl(path)}#breadcrumb` },
    mainEntity: mainEntity ? { "@id": mainEntity } : undefined,
  };
}

/** ItemList for the visible component catalog enumeration. */
export function componentListNode(entries: Array<CatalogEntry>) {
  return {
    "@type": "ItemList",
    "@id": `${absoluteUrl("/components")}#component-list`,
    name: "uilab component catalog",
    numberOfItems: entries.length,
    itemListOrder: "https://schema.org/ItemListUnordered",
    itemListElement: entries.map((entry, index) => ({
      "@type": "ListItem",
      position: index + 1,
      url: absoluteUrl(`/components/${entry.slug}`),
      name: entry.name,
    })),
  };
}

/** Catalog-page description shared by metadata and visible page copy. */
export function componentCatalogDescription(count: number) {
  return `uilab is a free MIT-licensed catalog of ${count} React components for agent chats, tool calls, approvals, plans, traces and usage, installed with the shadcn CLI.`;
}

/** Installation-page description shared by metadata and visible page copy. */
export const installationDescription =
  "Install uilab components with the shadcn CLI: set up theme tokens, the cn helper and motion once, then copy any component into your React or Next.js app.";

/** Answer-first sentence visible at the top of every component documentation page. */
export function componentIntro(entry: CatalogEntry) {
  const kind = entry.category === "screens" ? "AI interface screen" : "React component";
  return `${entry.name} is a free, open-source ${kind} for AI agents. ${entry.description}`;
}

/** Type-appropriate schema for the visible component described by a detail page. */
export function componentSoftwareNode(entry: CatalogEntry) {
  const path = `/components/${entry.slug}`;
  const url = absoluteUrl(path);
  return {
    "@type": "SoftwareSourceCode",
    "@id": `${url}#software`,
    name: entry.name,
    description: componentIntro(entry),
    url,
    codeRepository: `${siteConfig.github}/tree/main/registry/${entry.slug}`,
    programmingLanguage: "TypeScript",
    runtimePlatform: "React",
    license: "https://opensource.org/licenses/MIT",
    isAccessibleForFree: true,
    isPartOf: { "@id": schemaIds.library },
    author: { "@id": schemaIds.maintainer },
    maintainer: { "@id": schemaIds.maintainer },
  };
}

/** Shared schema nodes: entities plus the current page and its breadcrumbs. */
export function pageSchemaNodes({
  path,
  name,
  description,
  type,
  breadcrumbs,
  mainEntity,
  extra = [],
}: {
  path: string;
  name: string;
  description: string;
  type?: string | Array<string>;
  breadcrumbs: Array<BreadcrumbInput>;
  mainEntity?: string;
  extra?: Array<SchemaNode>;
}): Array<SchemaNode> {
  return [
    maintainerNode(),
    libraryNode(),
    websiteNode(),
    webPageNode({ path, name, description, type, mainEntity }),
    breadcrumbNode(path, breadcrumbs),
    ...extra,
  ];
}
