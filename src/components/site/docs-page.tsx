import { cn } from "@/lib/utils";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { Pager } from "@/components/ui/link";
import { shellFrame } from "@/components/ui/surface";
import { StatusPill } from "@/components/ui/status-pill";
import { TableOfContents } from "@/components/ui/table-of-contents";
import type { TocItem } from "@/components/ui/table-of-contents";

type PagerLink = { href: string; name: string };
type BreadcrumbLink = { href: string; name: string };

export function DocsPage({
  eyebrow,
  title,
  description,
  breadcrumbs,
  meta,
  toc = [],
  prev,
  next,
  children,
}: {
  eyebrow?: string;
  title: string;
  description: string;
  breadcrumbs?: Array<BreadcrumbLink>;
  meta?: React.ReactNode;
  toc?: Array<TocItem>;
  prev?: PagerLink;
  next?: PagerLink;
  children: React.ReactNode;
}) {
  return (
    <div className="flex gap-10 xl:gap-14">
      <article className="min-w-0 flex-1 pb-24">
        <header className="mb-10">
          {breadcrumbs && breadcrumbs.length > 0 && (
            <Breadcrumb
              className="mb-4"
              items={breadcrumbs.map((item) => ({ href: item.href, label: item.name }))}
            />
          )}
          {eyebrow && <p className="mb-3 label">{eyebrow}</p>}
          <h1 className="text-3xl font-semibold tracking-tight text-balance sm:text-[2.125rem]">
            {title}
          </h1>
          <p className="mt-3 max-w-2xl text-base text-pretty text-muted-foreground">
            {description}
          </p>
          {meta && <div className="mt-4 flex flex-wrap items-center gap-2">{meta}</div>}
        </header>
        <div className="flex flex-col gap-14">{children}</div>
        {(prev || next) && <Pager prev={prev} next={next} className="mt-20" />}
      </article>
      {toc.length > 0 && (
        <aside className="hidden w-52 shrink-0 xl:block">
          <div className="sticky top-24">
            <TableOfContents items={toc} />
          </div>
        </aside>
      )}
    </div>
  );
}

export function DocsSection({
  id,
  title,
  description,
  children,
}: {
  id: string;
  title: string;
  description?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="scroll-mt-24">
      <h2
        id={id}
        className="group mb-4 scroll-mt-24 text-xl font-semibold tracking-tight"
      >
        <a href={`#${id}`} className="outline-offset-4">
          {title}
          <span
            aria-hidden="true"
            className="ml-2 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100"
          >
            #
          </span>
        </a>
      </h2>
      {description && (
        <p className="-mt-2 mb-4 text-sm text-muted-foreground">{description}</p>
      )}
      {children}
    </section>
  );
}

export function Badge({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <StatusPill tone="neutral" size="sm" mono className={className}>
      {children}
    </StatusPill>
  );
}

export function Placeholder({ label, className }: { label: string; className?: string }) {
  return (
    <div
      className={cn(
        "relative flex items-center justify-center overflow-hidden",
        shellFrame,
        className,
      )}
    >
      <span className="relative label">{label}</span>
    </div>
  );
}
