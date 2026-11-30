// uilab (https://uilab.tmih06.com) · MIT License
// Copyright (c) 2026 TUFFUI contributors
// Copyright (c) 2026 tmih06
"use client";

import { useLabels } from "@/components/ui/i18n";
import { CaretLeft, CaretRight, MagnifyingGlass, Star } from "@phosphor-icons/react";
import { MotionConfig, motion } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button, IconButton } from "@/components/ui/action-button";
import { Skeleton, SkeletonGroup } from "@/components/ui/loading-skeleton";
import { RollingNumber } from "@/components/ui/rolling-number";
import { Shell, ShellHeader } from "@/components/ui/surface";
import { EASE_OUT } from "@/lib/motion-tokens";
import { cn } from "@/lib/utils";

export type ResultItem = {
  id: string;
  title: string;
  /** One line under the title, e.g. "Lisbon · 1.2 km from center". */
  meta?: string;
  /** Right-aligned price or score, e.g. "$214 / night". */
  price?: string;
  rating?: number;
  /** Image URL. Without one, a soft gradient placeholder from `tint`. */
  image?: string;
  /** Any CSS color for the placeholder. */
  tint?: string;
  badge?: string;
  action?: string;
};

export type ResultCarouselSkeletonOptions = {
  /** Placeholder card count. Defaults to the stale result count, then 3. */
  count?: number;
};

export type ResultCarouselProps = {
  /**
   * Results to show. Pass null while they load — the carousel renders a
   * layout-preserving skeleton. An empty array is a valid empty result set.
   */
  data: Array<ResultItem> | null;
  title: string;
  subtitle?: string;
  /** Smaller cards without images. */
  compact?: boolean;
  /** Force the skeleton while refetching, even with stale data at hand. */
  loading?: boolean;
  /** Shape hints for the loading skeleton. */
  skeleton?: ResultCarouselSkeletonOptions;
  onAction?: (item: ResultItem) => void;
  onOpen?: (item: ResultItem) => void;
  /** UI strings, for translating the carousel. */
  labels?: Partial<ResultCarouselLabels>;
  className?: string;
};

export type ResultCarouselLabels = {
  /** Announced while results load. */
  loading: string;
  /** Follows the result count in the default subtitle. */
  results: string;
  previous: string;
  next: string;
  /** Screen-reader name of the scrolling track. */
  track: (title: string) => string;
  /** Screen-reader name of one card. */
  slide: (index: number, total: number, title: string) => string;
  /** Read after the rating. */
  outOfFive: string;
};

const defaultLabels: ResultCarouselLabels = {
  loading: "Loading results",
  results: "results",
  previous: "Previous results",
  next: "Next results",
  track: (title) => `${title}, scroll horizontally`,
  slide: (index, total, title) => `${index} of ${total}: ${title}`,
  outOfFive: "out of 5",
};

export function ResultCarousel({
  data,
  loading = false,
  skeleton,
  ...props
}: ResultCarouselProps) {
  if (loading || data === null) {
    return <ResultCarouselSkeleton {...props} data={data} skeleton={skeleton} />;
  }
  return <ResultCarouselLoaded {...props} data={data} />;
}

function ResultCarouselLoaded({
  data,
  title,
  subtitle,
  compact = false,
  onAction,
  onOpen,
  labels: labelOverrides,
  className,
}: Omit<ResultCarouselProps, "loading" | "skeleton"> & { data: Array<ResultItem> }) {
  const labels = useLabels("result-carousel", defaultLabels, labelOverrides);
  const track = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: true, end: false });

  const measure = useCallback(() => {
    const el = track.current;
    if (!el) {
      return;
    }
    // scrollLeft runs negative in RTL, so measure distance from the start edge.
    const from = Math.abs(el.scrollLeft);
    setEdges({
      start: from <= 2,
      end: from + el.clientWidth >= el.scrollWidth - 2,
    });
  }, []);

  useEffect(() => {
    measure();
    const el = track.current;
    if (!el) {
      return;
    }
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [measure, data.length]);

  // Pages by one card; snapping lands it exactly on the next card's edge.
  const page = (dir: 1 | -1) => {
    const el = track.current;
    const card = el?.querySelector<HTMLElement>("[data-card]");
    if (!el || !card) {
      return;
    }
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const rtl = getComputedStyle(el).direction === "rtl";
    el.scrollBy({
      left: dir * (rtl ? -1 : 1) * (card.offsetWidth + 6),
      behavior: reduce ? "auto" : "smooth",
    });
  };

  return (
    <MotionConfig reducedMotion="user">
      <Shell
        className={cn("max-w-2xl", className)}
        aria-roledescription="carousel"
        aria-label={title}
      >
        <ShellHeader
          icon={MagnifyingGlass}
          title={title}
          subtitle={
            subtitle ?? (
              <>
                <RollingNumber value={data.length} /> {labels.results}
              </>
            )
          }
          aside={
            <>
              <IconButton
                icon={CaretLeft}
                iconWeight="bold"
                label={labels.previous}
                size="sm"
                variant="secondary"
                disabled={edges.start}
                className="rtl:[&_svg]:-scale-x-100"
                onClick={() => page(-1)}
              />
              <IconButton
                icon={CaretRight}
                iconWeight="bold"
                label={labels.next}
                size="sm"
                variant="secondary"
                disabled={edges.end}
                className="rtl:[&_svg]:-scale-x-100"
                onClick={() => page(1)}
              />
            </>
          }
        />
        <div
          ref={track}
          onScroll={measure}
          tabIndex={0}
          role="group"
          aria-label={labels.track(title)}
          className="flex snap-x snap-mandatory scroll-px-0 [scrollbar-width:none] gap-1.5 overflow-x-auto rounded-2xl outline-offset-2 [&::-webkit-scrollbar]:hidden"
        >
          {data.map((item, i) => (
            <motion.article
              key={item.id}
              data-card
              aria-roledescription="slide"
              aria-label={labels.slide(i + 1, data.length, item.title)}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: 0.24,
                ease: EASE_OUT,
                delay: Math.min(i, 5) * 0.05,
              }}
              className={cn(
                "flex shrink-0 snap-start flex-col overflow-hidden rounded-2xl bg-surface-inset",
                compact ? "w-52" : "w-60",
              )}
            >
              {!compact && (
                <button
                  type="button"
                  tabIndex={-1}
                  aria-hidden="true"
                  onClick={() => onOpen?.(item)}
                  className="relative m-1.5 mb-0 aspect-[4/3] overflow-hidden rounded-xl"
                  style={{
                    background: item.image
                      ? `center / cover url(${item.image})`
                      : `radial-gradient(120% 90% at 20% 10%, color-mix(in oklab, ${item.tint ?? "var(--brand)"} 55%, transparent), transparent 70%), linear-gradient(160deg, color-mix(in oklab, ${item.tint ?? "var(--brand)"} 30%, var(--surface)), var(--surface))`,
                  }}
                >
                  {item.badge && (
                    <span className="absolute start-2 top-2 rounded-full bg-surface-inset/90 px-2 py-0.5 text-[0.6875rem] font-medium">
                      {item.badge}
                    </span>
                  )}
                </button>
              )}
              <div className="flex flex-1 flex-col gap-1 p-3.5">
                <h4 className="truncate text-[0.875rem] font-medium">
                  {onOpen ? (
                    <button
                      type="button"
                      onClick={() => onOpen(item)}
                      className="max-w-full truncate text-start hover:underline"
                    >
                      {item.title}
                    </button>
                  ) : (
                    item.title
                  )}
                </h4>
                {item.meta && (
                  <p className="truncate text-xs text-muted-foreground">{item.meta}</p>
                )}
                <div className="mt-auto flex items-center gap-2 pt-2.5">
                  {item.rating !== undefined && (
                    <span className="flex items-center gap-1 text-xs tabular-nums">
                      <Star
                        weight="fill"
                        className="size-3.5 text-[#ff9f0a]"
                        aria-hidden="true"
                      />
                      {item.rating.toFixed(1)}
                      <span className="sr-only">{labels.outOfFive}</span>
                    </span>
                  )}
                  {item.price && (
                    <span className="ms-auto text-[0.8125rem] font-medium tabular-nums">
                      {item.price}
                    </span>
                  )}
                </div>
                {onAction && (
                  <Button
                    size="sm"
                    variant={i === 0 ? "primary" : "secondary"}
                    className="mt-2.5 w-full justify-center"
                    onClick={() => onAction(item)}
                  >
                    {item.action ?? "Select"}
                  </Button>
                )}
              </div>
            </motion.article>
          ))}
        </div>
      </Shell>
    </MotionConfig>
  );
}

/** Skeleton line for spots where a `<div>` would be invalid HTML, like inside the header's `<p>`. */
function TextLine({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "block animate-pulse rounded-lg bg-foreground/[0.06] motion-reduce:animate-none",
        className,
      )}
    />
  );
}

// Deterministic per-card widths — varied enough to read as distinct results,
// with nothing shaped like a real title, rating, or price.
const titleWidths = ["w-3/5", "w-1/2", "w-2/3", "w-1/2"];
const metaWidths = ["w-4/5", "w-2/3", "w-3/4", "w-3/5"];

function ResultCarouselSkeleton({
  data,
  title,
  subtitle,
  compact = false,
  onAction,
  skeleton,
  labels: labelOverrides,
  className,
}: Omit<ResultCarouselProps, "loading">) {
  const labels = useLabels("result-carousel", defaultLabels, labelOverrides);
  // Refetching with stale results keeps the stale card count; a first load
  // shows enough cards to hint that the track scrolls.
  const count = skeleton?.count ?? (data && data.length > 0 ? data.length : 3);

  return (
    <Shell
      className={cn("max-w-2xl", className)}
      aria-roledescription="carousel"
      aria-label={title}
    >
      <ShellHeader
        icon={MagnifyingGlass}
        title={title}
        subtitle={subtitle ?? <TextLine className="h-3 w-32" />}
        aside={
          <>
            <Skeleton className="size-8 rounded-full" />
            <Skeleton className="size-8 rounded-full" />
          </>
        }
      />
      <SkeletonGroup label={labels.loading}>
        {/* Same footprint as the scrolling track, but inert — nothing here
            can be scrolled, opened, or booked. */}
        <div className="flex gap-1.5 overflow-hidden rounded-2xl">
          {Array.from({ length: count }, (_, i) => (
            <div
              key={i}
              className={cn(
                "flex shrink-0 flex-col overflow-hidden rounded-2xl bg-surface-inset",
                compact ? "w-52" : "w-60",
              )}
            >
              {!compact && <Skeleton className="m-1.5 mb-0 aspect-[4/3] rounded-xl" />}
              <div className="flex flex-1 flex-col gap-1 p-3.5">
                <Skeleton className={cn("h-3.5", titleWidths[i % titleWidths.length])} />
                <Skeleton className={cn("h-3", metaWidths[i % metaWidths.length])} />
                <div className="mt-auto flex items-center gap-2 pt-2.5">
                  <Skeleton className="size-3.5 shrink-0 rounded-full" />
                  <Skeleton className="h-3 w-6" />
                  <Skeleton className="ms-auto h-3.5 w-12" />
                </div>
                {onAction && <Skeleton className="mt-2.5 h-8 w-full rounded-full" />}
              </div>
            </div>
          ))}
        </div>
      </SkeletonGroup>
    </Shell>
  );
}
