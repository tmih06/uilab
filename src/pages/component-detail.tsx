import { ArrowDown, ArrowUpRight } from "@phosphor-icons/react";
import { CodeBlock } from "@/components/docs/code-block";
import { ComponentPreview } from "@/components/docs/component-preview";
import { InstallBlock } from "@/components/docs/install-block";
import { SourceCode } from "@/components/docs/source-code";
import { SidebarNav } from "@/components/site/sidebar-nav";
import { CopyButton } from "@/components/ui/action-button";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { DefinitionTable } from "@/components/ui/data-table";
import { Collapsible } from "@/components/ui/disclosure";
import { ButtonLink, Pager } from "@/components/ui/link";
import { Badge, DocsSection, Placeholder } from "@/components/site/docs-page";
import { HueTag } from "@/components/ui/status-pill";
import { TableOfContents } from "@/components/ui/table-of-contents";
import { getCategory, getEntry, getNeighbors, getTag } from "@/lib/catalog";
import type { CatalogEntry } from "@/lib/catalog";
import { absoluteUrl, componentSoftwareNode, JsonLd, pageSchemaNodes } from "@/lib/seo";
import { siteConfig } from "@/lib/site";
import { useStaticData } from "@/static-data";

const toLink = (entry?: CatalogEntry) =>
  entry && { href: `/components/${entry.slug}`, name: entry.name };

/** The one-line install command, with its copy button. */
function InstallChip({ slug }: { slug: string }) {
  const prefix = "pnpm dlx shadcn@latest add";
  const url = `${siteConfig.url}/r/${slug}.json`;
  return (
    <div className="flex min-w-0 flex-1 items-center gap-1 rounded-full bg-surface-raised py-0.5 ps-3 pe-0.5 sm:w-80 sm:flex-none lg:w-96">
      <code dir="ltr" className="min-w-0 flex-1 truncate font-mono text-xs">
        <span className="text-muted-foreground">{prefix} </span>
        {url}
      </code>
      <CopyButton value={`${prefix} ${url}`} />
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
    { id: "source", title: "Source" },
    { id: "installation", title: "Installation" },
    { id: "usage", title: "Usage" },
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
          href="#source"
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

      <div className="mx-auto mt-6 flex w-full max-w-[90rem] items-start gap-10 xl:gap-14">
        <aside className="sticky top-24 hidden w-60 shrink-0 lg:block">
          <SidebarNav />
        </aside>
        <article className="mx-auto flex max-w-3xl min-w-0 flex-1 flex-col gap-14 pb-24">
          <header>
            <Breadcrumb
              className="mb-3"
              items={[
                { href: "/", label: "Home" },
                { href: "/components", label: "Components" },
                { href: path, label: entry.name },
              ]}
            />
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
              <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2">
                <h1 className="text-2xl font-semibold tracking-tight">{entry.name}</h1>
                <span className="flex flex-wrap items-center gap-1.5">
                  <Badge>
                    {entry.variants.length}{" "}
                    {entry.variants.length === 1 ? "variant" : "variants"}
                  </Badge>
                  {entry.status === "planned" && <Badge>In progress</Badge>}
                  <HueTag seed={entry.tags[0]} strong>
                    {getTag(entry.tags[0]).name}
                  </HueTag>
                  <HueTag seed={entry.category} strong>
                    {getCategory(entry.category).name}
                  </HueTag>
                  {entry.tags.slice(1).map((id) => (
                    <HueTag key={id} seed={id}>
                      #{id}
                    </HueTag>
                  ))}
                </span>
              </div>
              <div className="flex w-full min-w-0 flex-wrap items-center gap-2 sm:w-auto">
                <InstallChip slug={slug} />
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
            </div>
            <p
              title={description}
              className="mt-2 line-clamp-2 max-w-3xl text-[0.9375rem] text-pretty text-muted-foreground sm:line-clamp-1"
            >
              {description}
            </p>
          </header>
          <div className="lg:hidden">
            <Collapsible title="Components">
              <SidebarNav />
            </Collapsible>
          </div>
          {docs ? (
            <>
              <DocsSection id="source" title="Source">
                <SourceCode slug={slug} title={`components/ui/${slug}.tsx`} />
              </DocsSection>
              <DocsSection
                id="installation"
                title="Installation"
                description="Copies the component into components/ui and installs its dependencies and theme tokens."
              >
                <InstallBlock url={`${siteConfig.url}/r/${slug}.json`} />
              </DocsSection>
              <DocsSection
                id="usage"
                title="Usage"
                description="Pass in data and wire up the callbacks."
              >
                <CodeBlock code={docs.usage} html={staticData?.usageHtml ?? ""} />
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
              <DocsSection id="source" title="Source">
                <Placeholder label="Source code" className="h-[420px]" />
              </DocsSection>
              <DocsSection id="installation" title="Installation">
                <Placeholder label="pnpm · npm · yarn · bun" className="h-24" />
              </DocsSection>
              <DocsSection id="usage" title="Usage">
                <Placeholder label="Usage snippet" className="h-40" />
              </DocsSection>
              <DocsSection id="props" title="Props">
                <Placeholder label="Props table" className="h-48" />
              </DocsSection>
            </>
          )}
          {(prev || next) && (
            <Pager prev={toLink(prev)} next={toLink(next)} className="mt-6" />
          )}
        </article>
        <aside className="hidden w-52 shrink-0 xl:block">
          <div className="sticky top-24">
            <TableOfContents items={toc} />
          </div>
        </aside>
      </div>
    </>
  );
}
