import { ArrowUpRight } from "lucide-react";
import { Link } from "@/lib/navigation";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";
import { JsonLd, pageSchemaNodes, schemaIds } from "@/lib/seo";
import { siteConfig } from "@/lib/site";

const description = `Thanh Minh maintains uilab, a free open-source React component library for AI chat and agent interfaces, forked from TUFFUI.`;

const structured = pageSchemaNodes({
  path: "/about",
  type: ["AboutPage", "ProfilePage"],
  name: `About ${siteConfig.name}`,
  description,
  mainEntity: schemaIds.maintainer,
  breadcrumbs: [
    { name: "Home", path: "/" },
    { name: "About", path: "/about" },
  ],
});

export function AboutPage() {
  return (
    <>
      <JsonLd data={structured} />
      <SiteHeader />
      <main id="content" className="flex-1">
        <article className="mx-auto max-w-3xl px-4 py-20 sm:px-6 sm:py-28">
          <nav aria-label="Breadcrumb" className="mb-4">
            <ol className="flex items-center gap-1.5 text-sm text-muted-foreground">
              <li>
                <Link href="/" className="transition-colors hover:text-foreground">
                  Home
                </Link>
              </li>
              <li aria-hidden="true">/</li>
              <li aria-current="page" className="text-foreground">
                About
              </li>
            </ol>
          </nav>
          <p className="mb-3 label">About</p>
          <h1 className="text-4xl font-semibold tracking-tight text-balance">
            About {siteConfig.name}
          </h1>
          <p className="mt-5 text-lg leading-8 text-pretty text-muted-foreground">
            {description}
          </p>
          <div className="mt-10 flex flex-col gap-8 text-base leading-7">
            <section aria-labelledby="maintainer" className="scroll-mt-24">
              <h2 id="maintainer" className="text-xl font-semibold tracking-tight">
                Maintainer
              </h2>
              <p className="mt-3 text-muted-foreground">
                Thanh Minh ({siteConfig.maintainer.handle}) maintains uilab as an
                open-source fork of TUFFUI. The project is MIT licensed, keeps the full
                component source visible, and accepts issues and contributions on GitHub.
              </p>
              <ul className="mt-4 grid gap-2 sm:grid-cols-3">
                {[
                  { href: siteConfig.maintainer.url, label: "tmih06.com" },
                  { href: siteConfig.maintainer.github, label: "GitHub profile" },
                  { href: siteConfig.maintainer.x, label: "X profile" },
                ].map((link) => (
                  <li key={link.href}>
                    <a
                      href={link.href}
                      target="_blank"
                      rel="noreferrer"
                      className="group inline-flex items-center gap-1.5 rounded-full bg-surface px-4 py-2 text-sm font-medium transition-colors hover:text-brand"
                    >
                      {link.label}
                      <ArrowUpRight className="size-3.5" aria-hidden="true" />
                    </a>
                  </li>
                ))}
              </ul>
            </section>
            <section aria-labelledby="project" className="scroll-mt-24">
              <h2 id="project" className="text-xl font-semibold tracking-tight">
                Project
              </h2>
              <p className="mt-3 text-muted-foreground">
                uilab publishes copy-paste React components for agent chats, tool calls,
                approvals, plans, traces, memory and usage. Components install through the
                shadcn CLI into your own codebase rather than a closed dependency.
              </p>
              <div className="mt-4 flex flex-wrap gap-3">
                <Link
                  href="/components"
                  className="inline-flex h-10 items-center rounded-full bg-foreground px-5 text-sm font-medium text-background transition-opacity hover:opacity-90"
                >
                  Browse components
                </Link>
                <a
                  href={siteConfig.github}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-10 items-center rounded-full bg-surface px-5 text-sm font-medium transition-colors hover:text-brand"
                >
                  View source on GitHub
                </a>
              </div>
            </section>
          </div>
        </article>
      </main>
      <SiteFooter />
    </>
  );
}
