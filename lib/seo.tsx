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

/** JSON-LD as a script tag. Values come from our own catalog, never from users. */
export function JsonLd({ data }: { data: { [key: string]: JsonValue } }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(data).replaceAll("<", String.raw`\u003c`),
      }}
    />
  );
}
