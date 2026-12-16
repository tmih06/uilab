import { ArrowDown, ArrowUpRight } from "@phosphor-icons/react";
import { CodeBlock } from "@/components/docs/code-block";
import { ComponentPreview } from "@/components/docs/component-preview";
import { InstallBlock } from "@/components/docs/install-block";
import { useLivePlayground } from "@/components/docs/live-playground-store";
import { Badge, DocsSection, Placeholder } from "@/components/site/docs-page";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { CodeBlock as RegistryCodeBlock } from "@/components/ui/code-block";
import { DefinitionTable } from "@/components/ui/data-table";
import { ButtonLink, Pager } from "@/components/ui/link";
import { HueTag } from "@/components/ui/status-pill";
import { TableOfContents } from "@/components/ui/table-of-contents";
import { getCategory, getEntry, getNeighbors, getTag } from "@/lib/catalog";
import type { CatalogEntry } from "@/lib/catalog";
import { absoluteUrl, componentSoftwareNode, JsonLd, pageSchemaNodes } from "@/lib/seo";
import { siteConfig } from "@/lib/site";
import { useStaticData } from "@/static-data";

const toLink = (entry?: CatalogEntry) =>
  entry && { href: `/components/${entry.slug}`, name: entry.name };

/** Renders live JSX usage, theme tokens, and layer tweaks synced from the canvas above. */
function LiveUsageCode({
  slug,
  fallbackCode,
  fallbackHtml,
}: {
  slug: string;
  fallbackCode: string;
  fallbackHtml: string;
}) {
  const live = useLivePlayground(slug);

  if (!live) {
    return <CodeBlock code={fallbackCode} html={fallbackHtml} />;
  }

  return (
    <div data-testid="live-usage" className="flex flex-col gap-4">
      {live.hasCustomUsage ? (
        <RegistryCodeBlock
          data={{ code: live.usage, language: "tsx", filename: "Live from canvas" }}
          className="max-w-none"
        />
      ) : (
        <CodeBlock code={fallbackCode} html={fallbackHtml} />
      )}
      {live.isCustomTheme && (
        <RegistryCodeBlock
          data={{
            code: live.themeTokens,
            language: "text",
            filename: "globals.css tokens",
          }}
          className="max-w-none"
        />
      )}
      {live.layoutTweaks && (
        <RegistryCodeBlock
          data={{ code: live.layoutTweaks, language: "text", filename: "Layer tweaks" }}
          className="max-w-none"
        />
      )}
    </div>
  );
}

export function ComponentDetailPage({ slug }: { slug: string }) {
  const entry = getEntry(slug);
  if (!entry) {
    throw new Error(`Unknown component: ${slug}`);
  }

  const staticData = useStaticData().component;
  const docs = staticData?.slug === slug ? staticData.docs : undefined;
  const { prev, next } = getNeighbors(slug);

  const toc = [
    { id: "usage", title: "Usage" },
    { id: "installation", title: "Installation" },
    { id: "props", title: "Props" },
  ];

  const path = `/components/${slug}`;
  const url = absoluteUrl(path);
  const { description } = entry;
  const sourceUrl = `${siteConfig.github}/tree/main/registry/${entry.slug}`;
  const structured = pageSchemaNodes({
    path,
    type: "TechArticle",
    name: entry.name,
    description,
    breadcrumbs: [
      { name: "Home", path: "/" },
      { name: "Components", path: "/components" },
      { name: entry.name, path },
    ],
    mainEntity: `${url}#software`,
    extra: [componentSoftwareNode(entry)],
  });

  return (
    <>
      <JsonLd data={structured} />
      <section id="playground" aria-label="Playground" className="scroll-mt-24">
        <ComponentPreview slug={slug} variants={entry.variants} />
      </section>

      <div className="mt-14 flex justify-center sm:mt-16">
        <a
          href="#details"
          className="flex flex-col items-center gap-1.5 rounded-full px-4 py-2 text-muted-foreground transition-colors hover:text-foreground"
        >
          <span className="label">Details</span>
          <ArrowDown
            weight="bold"
            aria-hidden="true"
            className="size-4 animate-bounce motion-reduce:animate-none"
          />
        </a>
      </div>

      <div
        id="details"
        className="mx-auto mt-6 flex w-full max-w-6xl scroll-mt-24 justify-center gap-10 px-2 sm:px-4 xl:gap-14"
      >
        <article className="flex w-full max-w-3xl min-w-0 flex-1 flex-col gap-12 pb-24">
          <header className="flex flex-col gap-3">
            <Breadcrumb
              items={[
                { href: "/", label: "Home" },
                { href: "/components", label: "Components" },
                { href: path, label: entry.name },
              ]}
            />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2">
                <h1 className="text-2xl font-semibold tracking-tight">{entry.name}</h1>
                <span className="flex flex-wrap items-center gap-1.5">
                  <HueTag seed={entry.category} strong>
                    {getCategory(entry.category).name}
                  </HueTag>
                  <HueTag seed={entry.tags[0]}>{getTag(entry.tags[0]).name}</HueTag>
                  <Badge>
                    {entry.variants.length}{" "}
                    {entry.variants.length === 1 ? "example" : "examples"}
                  </Badge>
                  {entry.status === "planned" && <Badge>In progress</Badge>}
                </span>
              </div>
              <ButtonLink
                href={sourceUrl}
                external
                variant="quiet"
                icon={ArrowUpRight}
                iconWeight="bold"
              >
                Full source
              </ButtonLink>
            </div>
            <p className="max-w-2xl text-[0.9375rem] leading-relaxed text-pretty text-muted-foreground">
              {description}
            </p>
          </header>

          {docs ? (
            <>
              <DocsSection
                id="usage"
                title="Usage"
                description="Reflects live adjustments from the canvas playground above."
              >
                <LiveUsageCode
                  slug={slug}
                  fallbackCode={docs.usage}
                  fallbackHtml={staticData?.usageHtml ?? ""}
                />
              </DocsSection>
              <DocsSection
                id="installation"
                title="Installation"
                description="Adds the component to components/ui along with its dependencies and theme tokens."
              >
                <InstallBlock url={`${siteConfig.url}/r/${slug}.json`} />
              </DocsSection>
              <DocsSection id="props" title="Props">
                <DefinitionTable
                  rows={docs.props}
                  caption={`${entry.name} props`}
                  columns={[
                    {
                      key: "name",
                      label: "Prop",
                      mono: true,
                      nowrap: true,
                      isRequired: (row) => !!row.required,
                    },
                    { key: "type", label: "Type", mono: true, small: true, muted: true },
                    {
                      key: "default",
                      label: "Default",
                      mono: true,
                      small: true,
                      muted: true,
                    },
                    { key: "description", label: "Description", muted: true },
                  ]}
                />
                {docs.types && (
                  <CodeBlock
                    code={docs.types}
                    html={staticData?.typesHtml ?? ""}
                    lang="ts"
                    className="mt-4"
                  />
                )}
              </DocsSection>
            </>
          ) : (
            <>
              <DocsSection id="usage" title="Usage">
                <Placeholder label="Usage snippet" className="h-40" />
              </DocsSection>
              <DocsSection id="installation" title="Installation">
                <Placeholder label="pnpm · npm · yarn · bun" className="h-24" />
              </DocsSection>
              <DocsSection id="props" title="Props">
                <Placeholder label="Props table" className="h-48" />
              </DocsSection>
            </>
          )}
          {(prev || next) && (
            <Pager prev={toLink(prev)} next={toLink(next)} className="mt-4" />
          )}
        </article>
        <aside className="sticky top-24 hidden w-52 shrink-0 self-start xl:block">
          <TableOfContents items={toc} />
        </aside>
      </div>
    </>
  );
}
