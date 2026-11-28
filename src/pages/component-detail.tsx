import { ScreenPreview } from "@/components/docs/screen-preview";
import { CodeBlock } from "@/components/docs/code-block";
import { ComponentPreview } from "@/components/docs/component-preview";
import { InstallBlock } from "@/components/docs/install-block";
import { PropsTable } from "@/components/docs/props-table";
import { Badge, DocsPage, DocsSection, Placeholder } from "@/components/site/docs-page";
import { getCategory, getEntry, getNeighbors, isScreen } from "@/lib/catalog";
import type { CatalogEntry } from "@/lib/catalog";
import { absoluteUrl, JsonLd } from "@/lib/seo";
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

  const url = absoluteUrl(`/components/${slug}`);
  const structured = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "SoftwareSourceCode",
        name: `${entry.name} — ${siteConfig.name}`,
        description: entry.description,
        url,
        codeRepository: siteConfig.github,
        programmingLanguage: ["TypeScript", "React"],
        runtimePlatform: "React",
        license: "https://opensource.org/licenses/MIT",
        isAccessibleForFree: true,
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Components",
            item: absoluteUrl("/components"),
          },
          { "@type": "ListItem", position: 2, name: entry.name, item: url },
        ],
      },
    ],
  };

  return (
    <>
      <JsonLd data={structured} />
      <DocsPage
        eyebrow={getCategory(entry.category).name}
        title={entry.name}
        description={entry.description}
        meta={
          <>
            <Badge>
              {entry.variants.length}{" "}
              {entry.variants.length === 1 ? "variant" : "variants"}
            </Badge>
            <Badge>MIT</Badge>
            {entry.status === "planned" && <Badge>In progress</Badge>}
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
