// uilab (https://uilab.tmih06.com) · MIT License
// Copyright (c) 2026 TUFFUI contributors
// Copyright (c) 2026 tmih06
"use client";

import { useLabels } from "@/components/ui/i18n";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

export type TocItem = { id: string; title: string };
export type TableOfContentsItem = TocItem;

export type TableOfContentsLabels = {
  /** Visible title above the links. */
  title: string;
  /** Accessible name of the navigation landmark. */
  navigation: string;
};

const defaultLabels: TableOfContentsLabels = {
  title: "On this page",
  navigation: "On this page",
};

export type TableOfContentsProps = {
  /** Headings in document order. Each id must match an element in the page. */
  items: Array<TocItem>;
  /** UI strings, for translating. */
  labels?: Partial<TableOfContentsLabels>;
  className?: string;
};

/** Section links for the current page, highlighted by a scrollspy observer. */
export function TableOfContents({
  items,
  labels: labelOverrides,
  className,
}: TableOfContentsProps) {
  const strings = useLabels("table-of-contents", defaultLabels, labelOverrides);
  const labels = {
    title: strings.title,
    // The landmark follows a custom visible title unless it is overridden separately.
    navigation: labelOverrides?.navigation ?? labelOverrides?.title ?? strings.navigation,
  };
  const [activeId, setActiveId] = useState(items[0]?.id);
  // A clicked link keeps the highlight until the reader scrolls for themselves:
  // the last sections may never reach the reading zone.
  const locked = useRef(false);
  // Keep the first render deterministic when the item list changes; the observer
  // takes over after mount.
  const active = items.some((item) => item.id === activeId) ? activeId : items[0]?.id;

  useEffect(() => {
    if (items.length === 0 || typeof IntersectionObserver === "undefined") {
      return;
    }

    const targets = items
      .map((item) => document.getElementById(item.id))
      .filter((target): target is HTMLElement => target !== null);
    if (targets.length === 0) {
      return;
    }

    // An article in its own scroll box is read against that box, not the window.
    let root = targets[0].parentElement;
    while (
      root &&
      root !== document.body &&
      !(
        root.scrollHeight > root.clientHeight &&
        /auto|scroll/.test(getComputedStyle(root).overflowY)
      )
    ) {
      root = root.parentElement;
    }
    if (root === document.body || root === document.documentElement) {
      root = null;
    }

    const visible = new Set<string>();
    const observer = new IntersectionObserver(
      (entries) => {
        let changed = false;
        for (const entry of entries) {
          if (entry.isIntersecting) {
            if (!visible.has(entry.target.id)) {
              visible.add(entry.target.id);
              changed = true;
            }
          } else {
            changed = visible.delete(entry.target.id) || changed;
          }
        }
        if (!changed) {
          return;
        }
        const current = items.find((item) => visible.has(item.id));
        if (current && !locked.current) {
          setActiveId(current.id);
        }
      },
      // The window's top margin clears a sticky header, which a scroll box lacks.
      { root, rootMargin: root ? "0px 0px -70% 0px" : "-72px 0px -70% 0px" },
    );

    for (const target of new Set(targets)) {
      observer.observe(target);
    }
    // Input that can scroll hands the highlight back to the observer.
    const release = () => {
      locked.current = false;
    };
    const inputs = ["wheel", "touchstart", "pointerdown", "keydown"] as const;
    for (const input of inputs) {
      window.addEventListener(input, release, { capture: true, passive: true });
    }
    return () => {
      observer.disconnect();
      for (const input of inputs) {
        window.removeEventListener(input, release, { capture: true });
      }
    };
  }, [items]);

  if (items.length === 0) {
    return null;
  }

  return (
    <nav aria-label={labels.navigation} className={cn("text-sm", className)}>
      <p className="mb-2 px-3 text-[0.8125rem] font-medium">{labels.title}</p>
      <ul className="flex flex-col gap-0.5">
        {items.map((item) => (
          <li key={item.id}>
            <a
              href={`#${item.id}`}
              aria-current={active === item.id ? "location" : undefined}
              onClick={() => {
                locked.current = true;
                setActiveId(item.id);
              }}
              className={cn(
                "block rounded-full px-3 py-1 transition-colors",
                active === item.id
                  ? "bg-foreground/[0.06] text-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {item.title}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
