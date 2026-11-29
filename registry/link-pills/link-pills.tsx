// uilab (https://uilab.tmih06.com) · MIT License
// Copyright (c) 2026 TUFFUI contributors
// Copyright (c) 2026 tmih06
"use client";

import { useReducedMotion } from "motion/react";
import type { MouseEvent } from "react";
import { useLayoutEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

export type LinkPillItem = {
  key: string;
  href: string;
  label: React.ReactNode;
  count?: number;
  title?: string;
};

export type LinkPillsProps = {
  /** Accessible name of the navigation row. */
  label: string;
  items: Array<LinkPillItem>;
  activeKey: string;
  onValueChange?: (key: string, details: { keyboard: boolean }) => void;
  className?: string;
};

/** Anchor pills with one measured highlight sliding to the current link. */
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
  const reduce = useReducedMotion();

  useLayoutEffect(() => {
    const row = nav.current;
    const highlight = indicator.current;
    if (!row || !highlight) {
      return;
    }
    const place = () => {
      const active = row.querySelector<HTMLElement>("a[aria-current]");
      if (!active) {
        setReady(false);
        return;
      }
      Object.assign(highlight.style, {
        width: `${active.offsetWidth}px`,
        height: `${active.offsetHeight}px`,
        transform: `translate(${active.offsetLeft}px, ${active.offsetTop}px)`,
      });
      void highlight.offsetWidth;
      setReady(true);
    };
    place();
    const observer = new ResizeObserver(place);
    observer.observe(row);
    return () => observer.disconnect();
  }, [activeKey, items]);

  const click = (event: MouseEvent<HTMLAnchorElement>, key: string, active: boolean) => {
    if (
      !onValueChange ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }
    event.preventDefault();
    if (!active) {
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
          "pointer-events-none absolute top-0 left-0 rounded-full bg-foreground opacity-0",
          ready && "opacity-100",
        )}
        style={{
          transition: reduce
            ? "none"
            : "transform 480ms cubic-bezier(0.25,0.8,0.25,1), width 480ms cubic-bezier(0.25,0.8,0.25,1), height 480ms cubic-bezier(0.25,0.8,0.25,1), opacity 150ms linear",
        }}
      />
      {items.map((item) => {
        const active = item.key === activeKey;
        return (
          <a
            key={item.key || "all"}
            href={item.href}
            title={item.title}
            aria-current={active ? "true" : undefined}
            onClick={(event) => click(event, item.key, active)}
            className={cn(
              "relative z-10 inline-flex h-9 items-center gap-2 rounded-full px-4 text-sm font-medium transition-[color,background-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)]",
              active
                ? cn("bg-foreground text-background", ready && "bg-transparent")
                : "bg-surface text-foreground/80 hover:bg-surface-raised hover:text-foreground",
            )}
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
