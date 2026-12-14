// uilab (https://uilab.tmih06.com) · MIT License
// Copyright (c) 2026 TUFFUI contributors
// Copyright (c) 2026 tmih06
"use client";

import { useLabels } from "@/components/ui/i18n";
import { cn } from "@/lib/utils";

export type BreadcrumbItem = {
  href: string;
  label: string;
};

export type BreadcrumbLabels = {
  /** Accessible name of the navigation landmark. */
  navigation: string;
};

const defaultLabels: BreadcrumbLabels = {
  navigation: "Breadcrumb",
};

export type BreadcrumbProps = {
  /** Path segments in order; the final one is the current page. */
  items: Array<BreadcrumbItem>;
  /** Visual separator between segments. */
  separator?: React.ReactNode;
  /** UI strings, for translating. */
  labels?: Partial<BreadcrumbLabels>;
  className?: string;
};

/** The path to the current page. Parent segments are links; the last one is text. */
export function Breadcrumb({
  items,
  separator = "/",
  labels: labelOverrides,
  className,
}: BreadcrumbProps) {
  const labels = useLabels("breadcrumb", defaultLabels, labelOverrides);

  if (items.length === 0) {
    return null;
  }

  return (
    <nav
      aria-label={labels.navigation}
      className={cn("text-[0.8125rem] text-muted-foreground", className)}
    >
      <ol className="flex flex-wrap items-center gap-1.5">
        {items.map((item, index) => {
          const current = index === items.length - 1;
          return (
            <li key={item.href} className="flex min-w-0 items-center gap-1.5">
              {index > 0 && <span aria-hidden="true">{separator}</span>}
              {current ? (
                <span aria-current="page" className="min-w-0 text-foreground">
                  {item.label}
                </span>
              ) : (
                <a
                  href={item.href}
                  className="inline-flex min-h-6 min-w-0 items-center transition-colors hover:text-foreground"
                >
                  {item.label}
                </a>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
