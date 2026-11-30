"use client";

import { CaretLeft, CaretRight } from "@phosphor-icons/react";
import { useRef, useState } from "react";
import type { MouseEvent } from "react";
import type { DemoLocale } from "@/components/docs/demo";
import { Panel, Shell } from "@/components/ui/surface";
import { cn } from "@/lib/utils";
import { Breadcrumb } from "./breadcrumb";
import type { BreadcrumbItem } from "./breadcrumb";

const copy: Record<
  DemoLocale,
  {
    items: Array<BreadcrumbItem>;
    /** One line about each page, in the order of `items`. */
    descriptions: Array<string>;
  }
> = {
  en: {
    items: [
      { href: "/docs", label: "Documentation" },
      { href: "/docs/components", label: "Components" },
      { href: "/docs/components/navigation", label: "Navigation" },
    ],
    descriptions: [
      "Guides and references for building with the library.",
      "Every component, grouped by what it is for.",
      "Wayfinding patterns for moving through the documentation.",
    ],
  },
  ar: {
    items: [
      { href: "/docs", label: "المستندات" },
      { href: "/docs/components", label: "المكوّنات" },
      { href: "/docs/components/navigation", label: "التنقل" },
    ],
    descriptions: [
      "أدلة ومراجع للبناء باستخدام المكتبة.",
      "كل المكوّنات، مجمّعة حسب الغرض منها.",
      "أنماط إرشادية للتنقل بين أجزاء المستندات.",
    ],
  },
};

const isElement = (target: EventTarget): target is Element => "closest" in target;

export default function BreadcrumbDemo({
  variant,
  locale = "en",
}: {
  variant?: string;
  locale?: DemoLocale;
}) {
  const text = copy[locale];
  const custom = variant === "Custom separator";
  const last = text.items.length - 1;
  // The demo's own route: crumbs and the row in the card move it, the site stays.
  const [route, setRoute] = useState({ depth: last, animate: false });
  const card = useRef<HTMLDivElement>(null);
  const items = text.items.slice(0, route.depth + 1);

  const follow = (event: MouseEvent<HTMLElement>) => {
    const link = isElement(event.target) && event.target.closest("a[href]");
    if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
      return;
    }
    const depth = text.items.findIndex((item) => item.href === link.getAttribute("href"));
    if (depth < 0) {
      return;
    }
    event.preventDefault();
    const keyboard = event.detail === 0;
    setRoute({ depth, animate: !keyboard });
    // The link that was used is gone now, so focus moves to the page it opened.
    if (keyboard) {
      card.current?.focus({ preventScroll: true });
    }
  };

  return (
    // Delegated from the links inside, which carry the keyboard behaviour.
    <div className="w-full max-w-sm" onClick={follow}>
      <Breadcrumb items={items} separator={custom ? "›" : undefined} />
      <Shell className="mt-4">
        <Panel
          ref={card}
          tabIndex={-1}
          className="grid overflow-hidden outline-none focus-visible:outline-2 focus-visible:outline-ring"
        >
          {/*
           * The pages share one cell and sit side by side in depth order, so a
           * change slides the old one out as the new one comes in.
           */}
          {text.items.map((page, depth) => {
            // One level down, or back up from the deepest page.
            const down = depth < last;
            const next = text.items[down ? depth + 1 : depth - 1];
            const Caret = down ? CaretRight : CaretLeft;
            return (
              <div
                key={page.href}
                inert={depth !== route.depth}
                className={cn(
                  "col-start-1 row-start-1 min-w-0 p-4",
                  route.animate &&
                    "transition-[translate,opacity,visibility] duration-300 ease-[cubic-bezier(0.77,0,0.175,1)] motion-reduce:transition-[opacity,visibility]",
                  depth < route.depth &&
                    "invisible -translate-x-full opacity-0 rtl:translate-x-full",
                  depth > route.depth &&
                    "invisible translate-x-full opacity-0 rtl:-translate-x-full",
                )}
              >
                <p className="text-[0.9375rem] font-medium">{page.label}</p>
                {/* Two lines kept, so the card holds its height from page to page. */}
                <p className="mt-1 min-h-10 text-[0.8125rem] leading-5 text-muted-foreground">
                  {text.descriptions[depth]}
                </p>
                <a
                  href={next.href}
                  className={cn(
                    "mt-3 flex h-9 items-center justify-between gap-2 rounded-xl bg-foreground/[0.04] px-3 text-[0.8125rem] transition-colors hover:bg-foreground/[0.07]",
                    !down && "flex-row-reverse justify-end",
                  )}
                >
                  {next.label}
                  <Caret
                    weight="bold"
                    aria-hidden="true"
                    className="size-3.5 text-muted-foreground rtl:-scale-x-100"
                  />
                </a>
              </div>
            );
          })}
        </Panel>
      </Shell>
    </div>
  );
}
