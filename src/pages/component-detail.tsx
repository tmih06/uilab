import { ArrowUpRight } from "lucide-react";
import { ScreenPreview } from "@/components/docs/screen-preview";
import { CodeBlock } from "@/components/docs/code-block";
import { ComponentPreview } from "@/components/docs/component-preview";
import { InstallBlock } from "@/components/docs/install-block";
import { PropsTable } from "@/components/docs/props-table";
import { Badge, DocsPage, DocsSection, Placeholder } from "@/components/site/docs-page";
import { getCategory, getEntry, getNeighbors, isScreen } from "@/lib/catalog";
import type { CatalogEntry } from "@/lib/catalog";
import {
  absoluteUrl,
  componentIntro,
  componentSoftwareNode,
  JsonLd,
  pageSchemaNodes,
} from "@/lib/seo";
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
  const description = componentIntro(entry);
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
            <Badge>MIT</Badge>
            {entry.status === "planned" && <Badge>In progress</Badge>}
            <a
              href={sourceUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-6 items-center gap-1 rounded-full bg-foreground/[0.05] px-2.5 font-mono text-xs text-muted-foreground transition-colors hover:text-foreground"
            >
              Full source
              <ArrowUpRight className="size-3" aria-hidden="true" />
            </a>
          </>
        }
        toc={toc}
        prev={toLink(prev)}
        next={toLink(next)}
      >
        {docs ? (
          <>
            <DocsSection id="preview" title="Preview">
              {isScreen(entry) ? (
                <ScreenPreview slug={slug} variants={entry.variants} rtl={entry.rtl} />
              ) : (
                <ComponentPreview slug={slug} variants={entry.variants} rtl={entry.rtl} />
              )}
            </DocsSection>
            <DocsSection
              id="installation"
              title="Installation"
              description={
                isScreen(entry)
                  ? "Copies the screen into components/ and installs every component it uses, with their dependencies and theme tokens."
                  : "Copies the component into components/ui and installs its dependencies and theme tokens."
              }
            >
              <InstallBlock url={`${siteConfig.url}/r/${slug}.json`} />
              <p className="mt-3 text-sm text-muted-foreground">
                Prefer reading first?{" "}
                <a
                  href={sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="font-medium text-foreground underline decoration-muted-foreground/40 underline-offset-4 transition-colors hover:decoration-foreground"
                >
                  View the complete {entry.name} source on GitHub
                </a>
                . The CLI copies the same MIT-licensed source into your project.
              </p>
            </DocsSection>
            <DocsSection
              id="usage"
              title="Usage"
              description="Pass your own data and wire the callbacks to your agent runtime."
            >
              <CodeBlock code={docs.usage} html={staticData?.usageHtml ?? ""} />
            </DocsSection>
            <DocsSection id="props" title="Props">
              <PropsTable props={docs.props} />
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
