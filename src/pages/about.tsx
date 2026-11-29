import { ArrowUpRight } from "@phosphor-icons/react";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { ButtonLink } from "@/components/ui/link";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";
import { aboutDescription, JsonLd, pageSchemaNodes, schemaIds } from "@/lib/seo";
import { siteConfig } from "@/lib/site";

const structured = pageSchemaNodes({
  path: "/about",
  type: ["AboutPage", "ProfilePage"],
  name: `About ${siteConfig.name}`,
  description: aboutDescription,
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
          <Breadcrumb
            className="mb-4"
            items={[
              { href: "/", label: "Home" },
              { href: "/about", label: "About" },
            ]}
          />
          <p className="mb-3 label">About</p>
          <h1 className="text-4xl font-semibold tracking-tight text-balance">
            About {siteConfig.name}
          </h1>
          <p className="mt-5 text-lg leading-8 text-pretty text-muted-foreground">
            {aboutDescription}
          </p>
          <div className="mt-10 flex flex-col gap-8 text-base leading-7">
            <section aria-labelledby="maintainer" className="scroll-mt-24">
              <h2 id="maintainer" className="text-xl font-semibold tracking-tight">
                Maintainer
              </h2>
              <p className="mt-3 text-muted-foreground">
                Thanh Minh ({siteConfig.maintainer.handle}) builds and uses what&apos;s
                here.
              </p>
              <ul className="mt-4 grid gap-2 sm:grid-cols-3">
                {[
                  { href: siteConfig.maintainer.url, label: "tmih06.com" },
                  { href: siteConfig.maintainer.github, label: "GitHub profile" },
                  { href: siteConfig.maintainer.x, label: "X profile" },
                ].map((link) => (
                  <li key={link.href}>
                    <ButtonLink
                      href={link.href}
                      external
                      variant="raised"
                      icon={ArrowUpRight}
                      iconWeight="bold"
                      iconSide="end"
                    >
                      {link.label}
                    </ButtonLink>
                  </li>
                ))}
              </ul>
            </section>
            <section aria-labelledby="project" className="scroll-mt-24">
              <h2 id="project" className="text-xl font-semibold tracking-tight">
                Project
              </h2>
              <p className="mt-3 text-muted-foreground">
                This is a workbench, not a UI library. Some components are ones I reach
                for often, others are experiments that may change or disappear. I pull
                them into other projects with the shadcn CLI.
              </p>
              <div className="mt-4 flex flex-wrap gap-3">
                <ButtonLink href="/components" variant="primary" size="md">
                  Browse components
                </ButtonLink>
                <ButtonLink href={siteConfig.github} external variant="raised" size="md">
                  View source on GitHub
                </ButtonLink>
              </div>
            </section>
          </div>
        </article>
      </main>
      <SiteFooter />
    </>
  );
}
