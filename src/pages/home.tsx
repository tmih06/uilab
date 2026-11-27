import { ArrowRight, Star } from "lucide-react";
import { Link } from "@/lib/navigation";
import { ComponentCard } from "@/components/site/component-card";
import { GitHubStars } from "@/components/site/github-stars";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";
import { catalog, isNew, newestFirst } from "@/lib/catalog";
import { absoluteUrl, JsonLd } from "@/lib/seo";
import { siteConfig } from "@/lib/site";
import { useStaticData } from "@/src/static-data";

const structured = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      name: siteConfig.name,
      url: absoluteUrl("/"),
      description: siteConfig.description,
    },
    {
      "@type": "SoftwareSourceCode",
      name: siteConfig.name,
      description: siteConfig.description,
      url: absoluteUrl("/"),
      codeRepository: siteConfig.github,
      programmingLanguage: ["TypeScript", "React"],
      license: "https://opensource.org/licenses/MIT",
      isAccessibleForFree: true,
    },
  ],
};

export function HomePage() {
  const { stars } = useStaticData();
  return (
    <>
      <JsonLd data={structured} />
      <SiteHeader />
      <main id="content" className="flex-1">
        <section className="mx-auto max-w-[90rem] px-4 pt-4 sm:px-6">
          {/* Framed like a component card: a surface shell around an inset panel. */}
          <div className="rounded-[1.375rem] bg-surface p-1.5">
            <div className="flex flex-col items-center rounded-2xl bg-surface-inset px-4 py-20 text-center sm:px-6 sm:py-28">
              <div className="flex max-w-3xl flex-col items-center">
                <Link
                  href="/components/chat-thread"
                  className="group mb-6 inline-flex h-8 items-center gap-2 rounded-full bg-foreground/[0.06] ps-1 pe-3 text-[0.8125rem] text-muted-foreground transition-[background-color,color,scale] hover:bg-foreground/[0.09] hover:text-foreground active:scale-[0.97]"
                >
                  <span className="rounded-full bg-brand/15 px-2 py-0.5 text-xs font-medium text-brand">
                    New
                  </span>
                  <span className="whitespace-nowrap">
                    Right-to-left support
                    <span className="max-sm:hidden"> for Hebrew and Arabic</span>
                  </span>
                  <ArrowRight
                    className="size-3.5 transition-transform duration-150 group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </Link>
                <h1 className="text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
                  Free components for AI interfaces.
                </h1>
                <p className="mt-5 max-w-xl text-lg text-pretty text-muted-foreground">
                  Chats, tool calls, approvals, traces and usage for agents built on
                  Claude, OpenAI and agent SDKs. MIT-licensed with the full source,
                  installed with the shadcn CLI. No Pro tier, no paywall.
                </p>
                <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                  <Link
                    href="/components"
                    className="inline-flex h-10 items-center gap-2 rounded-full bg-foreground px-5 text-sm font-medium text-background transition-[opacity,scale] hover:opacity-90 active:scale-[0.97]"
                  >
                    Browse components
                    <ArrowRight className="size-4" aria-hidden="true" />
                  </Link>
                  <a
                    href={siteConfig.github}
                    className="inline-flex h-10 items-center gap-2 rounded-full bg-surface-raised px-5 text-sm font-medium transition-[background-color,scale] hover:bg-[color-mix(in_oklab,var(--surface-raised),var(--foreground)_7%)] active:scale-[0.97]"
                  >
                    <Star
                      className="size-4 text-[#ffd60a]"
                      fill="currentColor"
                      aria-hidden="true"
                    />
                    Star on GitHub
                    <GitHubStars
                      initial={stars}
                      className="-mr-1.5 rounded-full bg-foreground/[0.07] px-2 py-0.5 font-mono text-xs text-muted-foreground tabular-nums"
                    />
                  </a>
                </div>
              </div>
            </div>
          </div>
        </section>
        <section
          aria-labelledby="all-components"
          className="mx-auto max-w-[90rem] px-4 py-16 sm:px-6"
        >
          <div className="mb-8 flex items-end justify-between gap-4">
            <h2 id="all-components" className="text-2xl font-semibold tracking-tight">
              All components
            </h2>
            <span className="font-mono text-sm text-muted-foreground tabular-nums">
              {catalog.length} components
            </span>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {newestFirst().map((entry) => (
              <ComponentCard key={entry.slug} entry={entry} fresh={isNew(entry)} />
            ))}
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
