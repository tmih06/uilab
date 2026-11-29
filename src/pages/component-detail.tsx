import { ArrowUpRight } from "@phosphor-icons/react";
import { CodeBlock } from "@/components/docs/code-block";
import { ComponentPreview } from "@/components/docs/component-preview";
import { InstallBlock } from "@/components/docs/install-block";
import { DefinitionTable } from "@/components/ui/data-table";
import { ButtonLink } from "@/components/ui/link";
import { Badge, DocsPage, DocsSection, Placeholder } from "@/components/site/docs-page";
import { HueTag } from "@/components/ui/status-pill";
import { getCategory, getEntry, getNeighbors, getTag } from "@/lib/catalog";
import type { CatalogEntry } from "@/lib/catalog";
import { absoluteUrl, componentSoftwareNode, JsonLd, pageSchemaNodes } from "@/lib/seo";
import { siteConfig } from "@/lib/site";
import { useStaticData } from "@/src/static-data";

const toLink = (entry?: CatalogEntry) =>
  entry && { href: `/components/${entry.slug}`, name: entry.name };

export function ComponentDetailPage({ slug }: { slug: string }) {
  const entry = getEntry(slug);
  if (!entry) {
    throw new Error(`Unknown component: ${slug}`);
  }

  const staticData = useStaticData().component;
  const docs = staticData?.slug === slug ? staticData.docs : undefined;
  const { prev, next } = getNeighbors(slug);

  const toc = [
    { id: "preview", title: "Preview" },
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
      <DocsPage
        eyebrow={getCategory(entry.category).name}
        title={entry.name}
        description={description}
        breadcrumbs={[
          { href: "/", name: "Home" },
          { href: "/components", name: "Components" },
          { href: path, name: entry.name },
        ]}
        meta={
          <>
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
            <ButtonLink
              href={sourceUrl}
              external
              variant="quiet"
              icon={ArrowUpRight}
              iconWeight="bold"
            >
              Full source
            </ButtonLink>
          </>
        }
        toc={toc}
        prev={toLink(prev)}
        next={toLink(next)}
      >
        {docs ? (
          <>
            <DocsSection id="preview" title="Preview">
              <ComponentPreview slug={slug} variants={entry.variants} />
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
            <DocsSection id="preview" title="Preview">
              <Placeholder label="Preview / Code" className="h-[420px]" />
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
      </DocsPage>
    </>
  );
}
