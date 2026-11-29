"use client";

import type { DemoLocale } from "@/components/docs/demo";
import { Breadcrumb } from "./breadcrumb";
import type { BreadcrumbItem, BreadcrumbLabels } from "./breadcrumb";

const copy: Record<
  DemoLocale,
  {
    items: Array<BreadcrumbItem>;
    pageTitle: string;
    pageDescription: string;
    labels?: Partial<BreadcrumbLabels>;
  }
> = {
  en: {
    items: [
      { href: "/docs", label: "Documentation" },
      { href: "/docs/components", label: "Components" },
      { href: "/docs/components/navigation", label: "Navigation" },
    ],
    pageTitle: "Navigation",
    pageDescription: "Wayfinding patterns for moving through the documentation.",
    labels: { navigation: "Breadcrumb" },
  },
  he: {
    items: [
      { href: "/docs", label: "תיעוד" },
      { href: "/docs/components", label: "רכיבים" },
      { href: "/docs/components/navigation", label: "ניווט" },
    ],
    pageTitle: "ניווט",
    pageDescription: "דפוסי התמצאות למעבר בין חלקי התיעוד.",
    labels: { navigation: "נתיב ניווט" },
  },
  ar: {
    items: [
      { href: "/docs", label: "المستندات" },
      { href: "/docs/components", label: "المكوّنات" },
      { href: "/docs/components/navigation", label: "التنقل" },
    ],
    pageTitle: "التنقل",
    pageDescription: "أنماط إرشادية للتنقل بين أجزاء المستندات.",
    labels: { navigation: "مسار التنقل" },
  },
};

export default function BreadcrumbDemo({
  variant,
  locale = "en",
}: {
  variant?: string;
  locale?: DemoLocale;
}) {
  const text = copy[locale];
  const custom = variant === "Custom separator";

  return (
    <div className="w-full max-w-sm">
      <Breadcrumb
        items={text.items}
        separator={custom ? "›" : undefined}
        labels={text.labels}
      />
      <div className="mt-4 rounded-[1.375rem] bg-surface p-1.5">
        <div className="rounded-2xl bg-surface-inset p-4">
          <p className="text-[0.9375rem] font-medium">{text.pageTitle}</p>
          <p className="mt-1 text-[0.8125rem] text-muted-foreground">
            {text.pageDescription}
          </p>
        </div>
      </div>
    </div>
  );
}
