import { ComponentCard } from "@/components/site/component-card";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";
import { catalog, isNew, newestFirst } from "@/lib/catalog";
import { absoluteUrl, componentListNode, JsonLd, pageSchemaNodes } from "@/lib/seo";
import { siteConfig } from "@/lib/site";
import { useStaticData } from "@/src/static-data";

const entries = newestFirst();
const componentListId = `${absoluteUrl("/components")}#component-list`;
const structured = pageSchemaNodes({
  path: "/",
  type: "CollectionPage",
  name: `${siteConfig.name} — ${siteConfig.tagline}`,
  description: siteConfig.description,
  breadcrumbs: [{ name: "Home", path: "/" }],
  mainEntity: componentListId,
  extra: [componentListNode(entries)],
});

export function HomePage() {
  const { buildTime } = useStaticData();
  return (
    <>
      <JsonLd data={structured} />
      <SiteHeader />
      <main id="content" className="flex-1">
        <section
          aria-labelledby="all-components"
          className="mx-auto max-w-[90rem] px-4 pt-6 pb-16 sm:px-6"
        >
          <div className="mb-6 flex items-baseline justify-between gap-4">
            <h1 id="all-components" className="text-sm text-muted-foreground">
              {siteConfig.description}
            </h1>
            <span className="shrink-0 font-mono text-sm text-muted-foreground tabular-nums">
              {catalog.length} components
            </span>
          </div>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {entries.map((entry) => (
              <ComponentCard
                key={entry.slug}
                entry={entry}
                fresh={isNew(entry, buildTime)}
              />
            ))}
          </ul>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
