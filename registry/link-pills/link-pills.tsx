// uilab (https://uilab.tmih06.com) · MIT License
// Copyright (c) 2026 TUFFUI contributors
// Copyright (c) 2026 tmih06
"use client";

import type { MouseEvent } from "react";
import { useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { CSS_EASE_ARRIVE, CSS_EASE_OUT, CSS_EASE_TRAVEL } from "@/lib/motion-tokens";
import { cn } from "@/lib/utils";

/** Live `prefers-reduced-motion`, false on the server. */
function usePrefersReducedMotion() {
  return useSyncExternalStore(
    (onChange) => {
      const query = window.matchMedia("(prefers-reduced-motion: reduce)");
      query.addEventListener("change", onChange);
      return () => query.removeEventListener("change", onChange);
    },
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    () => false,
  );
}

export type LinkPillItem = {
  key: string;
  href: string;
  label: React.ReactNode;
  /** Small mono number after the label. */
  count?: number;
  /** Native tooltip, e.g. what the filter behind the link does. */
  title?: string;
};

export type LinkPillsProps = {
  /** Accessible name of the navigation landmark. */
  label: string;
  /** Pills in order. */
  items: Array<LinkPillItem>;
  /** Key of the current item; a key no item carries leaves the row without a current pill. */
  activeKey: string;
  /**
   * Unmodified primary clicks on an inactive pill are intercepted and reported
   * here, so the view can filter in place; `keyboard` tells an Enter press
   * (`detail === 0`) from a pointer. Middle clicks and modified clicks follow
   * the href as usual. Without this prop the pills are plain links.
   */
  onValueChange?: (key: string, details: { keyboard: boolean }) => void;
  className?: string;
};

/*
 * The highlight is a foreground-colored rounded element measured against the
 * current anchor. Until it has been placed (`ready`), the current pill paints
 * that background itself, so the prerendered markup already reads correctly and
 * the first placement fades in where it belongs instead of sliding in from the
 * corner. Once placed, the pill goes transparent and the highlight does the
 * sliding; the pill text flips its color a beat later so the highlight is
 * already underneath it.
 */
const travel = `480ms ${CSS_EASE_ARRIVE}`;
const indicatorTransition = `transform ${travel}, width ${travel}, height ${travel}, opacity 150ms linear`;
const pillTransition = `color 300ms ${CSS_EASE_TRAVEL} 90ms, background-color 150ms ${CSS_EASE_OUT}`;

/**
 * A wrapping row of real anchor pills — for filters that are links first —
 * with one highlight sliding to the current one. Rows wrap instead of
 * scrolling, and the highlight is re-measured whenever the layout shifts.
 */
export function LinkPills({
  label,
  items,
  activeKey,
  onValueChange,
  className,
}: LinkPillsProps) {
  const nav = useRef<HTMLElement>(null);
  const indicator = useRef<HTMLSpanElement>(null);
  const [ready, setReady] = useState(false);
  // Keyboard-initiated changes place the highlight instantly; the flag is
  // consumed by the next placement below.
  const [instant, setInstant] = useState(false);
  const reduce = usePrefersReducedMotion();

  useLayoutEffect(() => {
    const row = nav.current;
    const highlight = indicator.current;
    if (!row || !highlight) {
      return;
    }
    const place = () => {
      const active = row.querySelector<HTMLElement>("a[aria-current]");
      if (!active) {
        // Rows without a current pill forget their position, so the next
        // placement jumps instead of sliding in from wherever it was.
        setReady(false);
        return;
      }
      Object.assign(highlight.style, {
        width: `${active.offsetWidth}px`,
        height: `${active.offsetHeight}px`,
        transform: `translate(${active.offsetLeft}px, ${active.offsetTop}px)`,
      });
      // Commit the position while the transition is still off, so enabling it
      // never replays this placement as a slide.
      void highlight.offsetWidth;
      setReady(true);
    };
    place();
    setInstant(false);
    const observer = new ResizeObserver(place);
    observer.observe(row);
    const current = row.querySelector<HTMLElement>("a[aria-current]");
    if (current) {
      // Count and label changes can move the current pill without resizing the row.
      observer.observe(current);
    }
    return () => observer.disconnect();
  }, [activeKey, items]);

  const click = (event: MouseEvent<HTMLAnchorElement>, key: string) => {
    if (!onValueChange) {
      return;
    }
    if (
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }
    event.preventDefault();
    if (key !== activeKey) {
      setInstant(event.detail === 0);
      onValueChange(key, { keyboard: event.detail === 0 });
    }
  };

  return (
    <nav
      ref={nav}
      aria-label={label}
      className={cn("relative flex flex-wrap gap-2", className)}
    >
      <span
        ref={indicator}
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute top-0 left-0 rounded-full bg-foreground",
          ready ? "opacity-100" : "opacity-0",
        )}
        style={{
          transition: ready && !reduce && !instant ? indicatorTransition : "none",
        }}
      />
      {items.map((item) => {
        const active = item.key === activeKey;
        return (
          <a
            key={item.key}
            href={item.href}
            title={item.title}
            aria-current={active ? "true" : undefined}
            onClick={(event) => click(event, item.key)}
            className={cn(
              "relative z-10 inline-flex h-9 items-center gap-2 rounded-full px-4 text-sm font-medium",
              "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
              active
                ? cn("text-background", ready ? "bg-transparent" : "bg-foreground")
                : "bg-surface text-foreground/80 hover:bg-surface-raised hover:text-foreground",
            )}
            style={{ transition: reduce ? "none" : pillTransition }}
          >
            {item.label}
            {item.count !== undefined && (
              <span className="font-mono text-xs tabular-nums opacity-60">
                {item.count}
              </span>
            )}
          </a>
        );
      })}
    </nav>
  );
}
