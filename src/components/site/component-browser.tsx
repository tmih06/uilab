"use client";

import { useSyncExternalStore } from "react";
import type { CatalogEntry, ReuseTagId } from "@/lib/catalog";
import { categories, isNew, reuseTags } from "@/lib/catalog";
import type { CatalogFilter } from "@/lib/catalog-filter";
import { filterSearch, matchesFilter, parseFilter } from "@/lib/catalog-filter";
import { LinkPills } from "@/components/ui/link-pills";
import { cn } from "@/lib/utils";
import { ComponentCard } from "./component-card";
import { ComponentThumbnail } from "./component-thumbnail";
import { useGridMotion, useMorph } from "./filter-motion";
import { QuickViewHost } from "./quick-view";

const FILTER_EVENT = "catalog-filter";

// A filtered URL applies on load without motion; only later changes animate.
let changedByUser = false;
const shouldAnimate = () => changedByUser;

function subscribe(onChange: () => void) {
  const changed = () => {
    changedByUser = true;
    onChange();
  };
  window.addEventListener("popstate", changed);
  window.addEventListener(FILTER_EVENT, changed);
  return () => {
    window.removeEventListener("popstate", changed);
    window.removeEventListener(FILTER_EVENT, changed);
  };
}

function setFilter(next: CatalogFilter) {
  const { pathname, hash } = window.location;
  const url = pathname + filterSearch(next, window.location.search) + hash;
  window.history.pushState(null, "", url);
  window.dispatchEvent(new Event(FILTER_EVENT));
}

/** The address bar is the filter state, so filtered views can be shared and revisited. */
function useCatalogFilter() {
  const search = useSyncExternalStore(
    subscribe,
    () => window.location.search,
    () => "",
  );
  return { filter: parseFilter(search), search, setFilter };
}

export function ComponentBrowser({
  entries,
  buildTime,
  gridClassName = "sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4",
}: {
  entries: Array<CatalogEntry>;
  buildTime?: number;
  gridClassName?: string;
}) {
  const { filter, search, setFilter } = useCatalogFilter();
  const matches = entries.map((entry) => matchesFilter(entry, filter));
  const shown = matches.filter(Boolean).length;
  const grid = useGridMotion(matches, shouldAnimate);
  const categoryRows = useMorph(filter.reuse ?? "", grid, shouldAnimate);
  const bake = new URLSearchParams(search).get("bake");
  const bakeEntry = bake ? entries.find((entry) => entry.slug === bake) : undefined;

  if (bakeEntry) {
    return (
      <div data-bake-stage="" className="fixed inset-0 z-[100] bg-surface-inset">
        <ComponentThumbnail slug={bakeEntry.slug} variant={bakeEntry.variants[0]} />
      </div>
    );
  }

  const select = (reuse?: ReuseTagId, category?: CatalogFilter["category"]) => {
    setFilter({ reuse, category });
  };
  const hrefFor = (reuse?: ReuseTagId, category?: CatalogFilter["category"]) =>
    filterSearch({ reuse, category }, search) || "?";

  const reuseItems = [
    { key: "", href: hrefFor(), label: "All", count: entries.length },
    ...reuseTags.map((tag) => ({
      key: tag.id,
      href: hrefFor(tag.id),
      label: tag.name,
      title: tag.description,
      count: entries.filter((entry) => entry.tags.includes(tag.id)).length,
    })),
  ];

  return (
    <div>
      <p aria-live="polite" className="sr-only">
        {`Showing ${shown} of ${entries.length} components`}
      </p>
      <div className="mb-6 flex flex-col">
        <LinkPills
          label="Reuse"
          items={reuseItems}
          activeKey={filter.reuse ?? ""}
          onValueChange={(key) => select(reuseTags.find((tag) => tag.id === key)?.id)}
        />
        {/* One row per reuse tier, stacked: they morph into each other and fold away for All. */}
        <div ref={categoryRows} data-morph className="-mx-1">
          {reuseTags.map((tier) => {
            const shownTier = filter.reuse === tier.id;
            const inTier = entries.filter((entry) =>
              matchesFilter(entry, { reuse: tier.id }),
            );
            const items = [
              {
                key: "any",
                href: hrefFor(tier.id),
                label: "Any category",
                count: inTier.length,
              },
              ...categories.flatMap((category) => {
                const count = inTier.filter(
                  (entry) => entry.category === category.id,
                ).length;
                return count > 0
                  ? [
                      {
                        key: category.id,
                        href: hrefFor(tier.id, category.id),
                        label: category.name,
                        count,
                      },
                    ]
                  : [];
              }),
            ];
            return (
              <div
                key={tier.id}
                data-variant={tier.id}
                data-active={shownTier ? "" : undefined}
                className="px-1 pt-3 pb-1"
              >
                <LinkPills
                  label="Category"
                  items={items}
                  activeKey={shownTier ? (filter.category ?? "any") : ""}
                  onValueChange={(key) =>
                    select(
                      tier.id,
                      key === "any"
                        ? undefined
                        : categories.find((category) => category.id === key)?.id,
                    )
                  }
                />
              </div>
            );
          })}
        </div>
      </div>

      {/* content-start: while the height eases, spare room must not stretch the rows.
          grid-cols-1: an implicit column grows to its widest card, past a phone. */}
      <ul
        ref={grid}
        className={cn("grid grid-cols-1 content-start gap-4", gridClassName)}
      >
        {entries.map((entry, index) => (
          <ComponentCard
            key={entry.slug}
            entry={entry}
            fresh={buildTime ? isNew(entry, buildTime) : false}
            eager={index < 8}
          />
        ))}
      </ul>
      <QuickViewHost />
    </div>
  );
}
