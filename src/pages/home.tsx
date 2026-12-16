import { ComponentBrowser } from "@/components/site/component-browser";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";
import { catalog, newestFirst } from "@/lib/catalog";
import { absoluteUrl, componentListNode, JsonLd, pageSchemaNodes } from "@/lib/seo";
import { siteConfig } from "@/lib/site";
import { useStaticData } from "@/static-data";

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
  if (
    typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).has("bake")
  ) {
    return <ComponentBrowser entries={entries} buildTime={buildTime} />;
  }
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
          <ComponentBrowser entries={entries} buildTime={buildTime} />
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
