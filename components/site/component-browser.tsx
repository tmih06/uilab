"use client";

import type { MouseEvent, ReactNode } from "react";
import { useLayoutEffect, useRef, useSyncExternalStore } from "react";
import type { CatalogEntry, ReuseTagId } from "@/lib/catalog";
import { categories, isNew, reuseTags } from "@/lib/catalog";
import type { CatalogFilter } from "@/lib/catalog-filter";
import { filterSearch, matchesFilter, parseFilter } from "@/lib/catalog-filter";
import { cn } from "@/lib/utils";
import { ComponentCard } from "./component-card";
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

/** The address bar is the filter state, so filtered views can be shared and revisited. */
function useCatalogFilter() {
  const search = useSyncExternalStore(
    subscribe,
    () => window.location.search,
    () => "",
  );
  const setFilter = (next: CatalogFilter) => {
    const { pathname, hash } = window.location;
    const url = pathname + filterSearch(next, window.location.search) + hash;
    window.history.pushState(null, "", url);
    window.dispatchEvent(new Event(FILTER_EVENT));
  };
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

  const select = (reuse?: ReuseTagId, category?: CatalogFilter["category"]) => {
    setFilter({ reuse, category });
  };
  const hrefFor = (reuse?: ReuseTagId, category?: CatalogFilter["category"]) =>
    filterSearch({ reuse, category }, search) || "?";

  return (
    <div>
      <p aria-live="polite" className="sr-only">
        {`Showing ${shown} of ${entries.length} components`}
      </p>
      <div className="mb-6 flex flex-col">
        <PillNav label="Reuse" activeKey={filter.reuse ?? ""}>
          <Pill
            href={hrefFor()}
            active={!filter.reuse}
            onSelect={() => select()}
            label="All"
            count={entries.length}
          />
          {reuseTags.map((tag) => (
            <Pill
              key={tag.id}
              href={hrefFor(tag.id)}
              active={filter.reuse === tag.id}
              onSelect={() => select(tag.id)}
              label={tag.name}
              title={tag.description}
              count={entries.filter((entry) => entry.tags.includes(tag.id)).length}
            />
          ))}
        </PillNav>
        {/* One row per reuse tier, stacked: they morph into each other and fold away for All. */}
        <div ref={categoryRows} data-morph className="-mx-1">
          {reuseTags.map((tier) => {
            const shownTier = filter.reuse === tier.id;
            const inTier = entries.filter((entry) =>
              matchesFilter(entry, { reuse: tier.id }),
            );
            return (
              <div
                key={tier.id}
                data-variant={tier.id}
                data-active={shownTier ? "" : undefined}
                className="px-1 pt-3 pb-1"
              >
                <PillNav
                  label="Category"
                  activeKey={shownTier ? (filter.category ?? "any") : ""}
                >
                  <Pill
                    href={hrefFor(tier.id)}
                    active={shownTier && !filter.category}
                    onSelect={() => select(tier.id)}
                    label="Any category"
                    count={inTier.length}
                  />
                  {categories.map((category) => {
                    const count = inTier.filter(
                      (entry) => entry.category === category.id,
                    ).length;
                    return count > 0 ? (
                      <Pill
                        key={category.id}
                        href={hrefFor(tier.id, category.id)}
                        active={shownTier && filter.category === category.id}
                        onSelect={() => select(tier.id, category.id)}
                        label={category.name}
                        count={count}
                      />
                    ) : null;
                  })}
                </PillNav>
              </div>
            );
          })}
        </div>
      </div>

      <ul ref={grid} className={cn("grid gap-4", gridClassName)}>
        {entries.map((entry) => (
          <ComponentCard
            key={entry.slug}
            entry={entry}
            fresh={buildTime ? isNew(entry, buildTime) : false}
          />
        ))}
      </ul>
      <QuickViewHost />
    </div>
  );
}

/** A row of pills with one highlight that slides to the active one. */
function PillNav({
  label,
  activeKey,
  children,
}: {
  label: string;
  activeKey: string;
  children: ReactNode;
}) {
  const nav = useRef<HTMLElement>(null);
  const indicator = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const row = nav.current;
    const highlight = indicator.current;
    if (!row || !highlight) {
      return;
    }
    const place = () => {
      const active = row.querySelector<HTMLElement>("a[aria-current]");
      if (!active) {
        // Hidden rows forget their position, so the next placement jumps.
        delete row.dataset.ready;
        return;
      }
      Object.assign(highlight.style, {
        width: `${active.offsetWidth}px`,
        height: `${active.offsetHeight}px`,
        transform: `translate(${active.offsetLeft}px, ${active.offsetTop}px)`,
      });
      // The first placement must not slide in from the corner.
      void highlight.offsetWidth;
      row.dataset.ready = "";
    };
    place();
    const observer = new ResizeObserver(place);
    observer.observe(row);
    return () => observer.disconnect();
  }, [activeKey]);

  return (
    <nav
      ref={nav}
      aria-label={label}
      className="filter-nav relative flex flex-wrap gap-2"
    >
      <span ref={indicator} aria-hidden="true" className="filter-indicator" />
      {children}
    </nav>
  );
}

/** A real link to the filtered view, upgraded to filter in place. */
function Pill({
  href,
  active,
  onSelect,
  label,
  title,
  count,
}: {
  href: string;
  active: boolean;
  onSelect: () => void;
  label: string;
  title?: string;
  count: number;
}) {
  const onClick = (event: MouseEvent) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey) {
      return;
    }
    if (event.shiftKey || event.altKey) {
      return;
    }
    event.preventDefault();
    if (!active) {
      onSelect();
    }
  };
  return (
    <a
      href={href}
      title={title}
      aria-current={active ? "true" : undefined}
      onClick={onClick}
      className="filter-pill relative z-10 inline-flex h-9 items-center gap-2 rounded-full px-4 text-sm font-medium"
    >
      {label}
      <span className="font-mono text-xs tabular-nums opacity-60">{count}</span>
    </a>
  );
}
