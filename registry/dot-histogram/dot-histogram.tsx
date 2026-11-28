// TUFFER-UI (https://ui.tmih06.com) · MIT License
// Copyright (c) 2026 TUFFUI contributors
// Copyright (c) 2026 tmih06
"use client";

import { ChartScatter } from "@phosphor-icons/react";
import { AnimatePresence, MotionConfig, motion, useReducedMotion } from "motion/react";
import { useLayoutEffect, useRef, useState } from "react";
import { Skeleton, SkeletonGroup } from "@/components/ui/loading-skeleton";
import { Panel, Shell, ShellHeader } from "@/components/ui/surface";
import { EASE_OUT, enter, exit } from "@/lib/motion-tokens";
import { cn } from "@/lib/utils";

export type DotHistogramBin = {
  from: number;
  to: number;
  count: number;
  flagged: boolean;
};

export type DotHistogramProps = {
  /** Raw samples, e.g. one response time per run. Pass null while they load. */
  values: Array<number> | null;
  /** Force the skeleton while refetching, even when stale samples are available. */
  loading?: boolean;
  title: string;
  subtitle?: string;
  /** Samples at or above this value are flagged, e.g. a timeout. */
  threshold?: number;
  /** What a flagged sample means, shown in the tooltip and the footer. */
  thresholdLabel?: string;
  /** Number of columns. */
  bins?: number;
  /** What one sample is called, plural: "runs", "requests". */
  unit?: string;
  /** Formats axis labels and the tooltip. */
  format?: (value: number) => string;
  onSelect?: (bin: DotHistogramBin) => void;
  /** Your own UI strings, for translating. */
  labels?: Partial<DotHistogramLabels>;
  /** BCP 47 locale for the sample count in the header. */
  locale?: string;
  className?: string;
};

export type DotHistogramLabels = {
  /** Screen-reader announcement while the distribution is loading. */
  loading: string;
  /** A number of samples. `formatted` is `count` already formatted. Defaults to "{count} {unit}". */
  count: (count: number, formatted: string) => string;
  median: string;
  p95: string;
  /** Footer note when tall columns group samples. */
  perDot: (count: string) => string;
  /** Screen-reader summary of the chart. */
  summary: (count: string, median: string, p95: string) => string;
  /** Screen-reader hint on the chart. */
  instructions: (title: string) => string;
  /** Screen-reader reading of one column. */
  range: (from: string, to: string, count: string) => string;
};

const STEP = 7;
const R = 2.4;
const MAX_ROWS = 18;
const AXIS = 22;

function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  // null until measured: the chart draws once at its real width, so entrance
  // animations don't tween from a guessed size.
  const [width, setWidth] = useState<number | null>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) {
      return;
    }
    setWidth(el.getBoundingClientRect().width);
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return [ref, width ?? 520, width !== null] as const;
}

function quantile(sorted: Array<number>, q: number) {
  if (!sorted.length) {
    return 0;
  }
  const i = (sorted.length - 1) * q;
  const lo = Math.floor(i);
  return sorted[lo] + (sorted[Math.ceil(i)] - sorted[lo]) * (i - lo);
}

/**
 * A distribution drawn as dots: every column is a range, every dot a sample
 * (or a fixed group of samples when columns get tall). Dots stack outward from
 * the middle line, so the shape reads like a violin.
 */
export function DotHistogram({ values, loading = false, ...props }: DotHistogramProps) {
  if (loading || values === null) {
    return <DotHistogramSkeleton {...props} values={values} />;
  }
  return <DotHistogramLoaded {...props} values={values} />;
}

function DotHistogramLoaded({
  values,
  title,
  subtitle,
  threshold,
  thresholdLabel = "over limit",
  bins: binCount = 48,
  unit = "samples",
  format = (v) => `${+v.toFixed(2)}`,
  onSelect,
  labels: labelOverrides,
  locale = "en-US",
  className,
}: Omit<DotHistogramProps, "values" | "loading"> & { values: Array<number> }) {
  const labels: DotHistogramLabels = {
    loading: "Loading distribution",
    count: (_, formatted) => `${formatted} ${unit}`,
    median: "Median",
    p95: "p95",
    perDot: (count) => `1 dot = ${count}`,
    summary: (count, median, p95) => `${count}, median ${median}, p95 ${p95}`,
    instructions: (title) => `${title}. Use arrow keys to read columns.`,
    range: (from, to, count) => `${from} to ${to}: ${count}`,
    ...labelOverrides,
  };
  const count = (n: number) => labels.count(n, String(n));
  const reduce = useReducedMotion();
  const [ref, width, measured] = useWidth();
  const [active, setActive] = useState<number | null>(null);
  const [fromKeyboard, setFromKeyboard] = useState(false);

  const sorted = [...values].sort((a, b) => a - b);
  const median = quantile(sorted, 0.5);
  const p95 = quantile(sorted, 0.95);
  const top = Math.max(sorted.at(-1) ?? 1, threshold ? threshold * 1.04 : 0) || 1;
  // Put the threshold on a column edge, so no column is half flagged.
  const size =
    threshold && threshold < top
      ? threshold / Math.max(1, Math.round((binCount * threshold) / top))
      : top / binCount;

  const bins: Array<DotHistogramBin> = Array.from({ length: binCount }, (_, i) => ({
    from: i * size,
    to: (i + 1) * size,
    count: 0,
    flagged: threshold !== undefined && i * size >= threshold - size / 1000,
  }));
  for (const v of values) {
    bins[Math.min(Math.floor(v / size), binCount - 1)].count++;
  }

  const peak = Math.max(1, ...bins.map((b) => b.count));
  // Tall columns switch to one dot per group so the chart keeps its height.
  const per = Math.max(1, Math.ceil(peak / MAX_ROWS));
  const rows = Math.ceil(peak / per);
  const plotH = Math.max(rows, 6) * STEP + STEP;
  const mid = plotH / 2;
  const colW = width / binCount;
  const x = (v: number) => (v / (binCount * size)) * width;
  const flagged = values.filter((v) => threshold !== undefined && v >= threshold).length;

  const activeBin = active === null ? null : bins[active];

  const select = (index: number | null, keyboard: boolean) => {
    setFromKeyboard(keyboard);
    setActive(index);
    if (index !== null) {
      onSelect?.(bins[index]);
    }
  };

  const onKeyDown = (event: React.KeyboardEvent) => {
    const filled = bins.flatMap((b, i) => (b.count ? [i] : []));
    if (!filled.length) {
      return;
    }
    const at = active === null ? -1 : filled.indexOf(active);
    const keys = new Map([
      ["ArrowRight", at + 1],
      ["ArrowLeft", at === -1 ? filled.length - 1 : at - 1],
      ["Home", 0],
      ["End", filled.length - 1],
    ]);
    if (event.key === "Escape") {
      return select(null, true);
    }
    const target = keys.get(event.key);
    if (target === undefined) {
      return;
    }
    event.preventDefault();
    select(filled[(target + filled.length) % filled.length], true);
  };

  return (
    <MotionConfig reducedMotion="user">
      <Shell className={cn("max-w-2xl", className)}>
        <ShellHeader
          icon={ChartScatter}
          title={title}
          subtitle={subtitle}
          aside={
            <span className="font-mono text-xs text-muted-foreground tabular-nums">
              {labels.count(values.length, values.length.toLocaleString(locale))}
            </span>
          }
        />
        <Panel className="p-4">
          <div
            ref={ref}
            tabIndex={0}
            role="group"
            aria-label={labels.instructions(title)}
            onKeyDown={onKeyDown}
            onBlur={() => fromKeyboard && setActive(null)}
            className="relative rounded-xl outline-offset-4"
          >
            {/* The value axis runs left to right in every language; labels keep their own direction. */}
            <svg
              direction="ltr"
              key={measured ? "measured" : "guess"}
              visibility={measured ? undefined : "hidden"}
              role="img"
              aria-label={`${labels.summary(count(values.length), format(median), format(p95))}${threshold !== undefined ? `, ${flagged} ${thresholdLabel}` : ""}`}
              width={width}
              height={plotH + AXIS}
              className="block overflow-visible [&_text]:[unicode-bidi:plaintext]"
              onPointerLeave={() => select(null, false)}
            >
              {[0.25, 0.5, 0.75].map((t) => (
                <line
                  key={t}
                  x1={width * t}
                  x2={width * t}
                  y1={0}
                  y2={plotH}
                  className="stroke-foreground/10"
                  strokeDasharray="2 4"
                />
              ))}

              {active !== null && activeBin && (
                <rect
                  x={active * colW}
                  y={0}
                  width={colW}
                  height={plotH}
                  rx={Math.min(colW / 2, 6)}
                  className="fill-foreground/[0.06]"
                />
              )}

              {bins.map((bin, i) => {
                const dots = Math.ceil(bin.count / per);
                const cx = (i + 0.5) * colW;
                return (
                  <motion.g
                    key={i}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{
                      duration: 0.3,
                      ease: EASE_OUT,
                      delay: reduce ? 0 : i * 0.008,
                    }}
                  >
                    <g
                      className={cn(
                        "transition-opacity duration-150",
                        bin.flagged ? "fill-negative" : "fill-brand",
                        active !== null && active !== i && "opacity-45",
                        fromKeyboard && "duration-0",
                      )}
                    >
                      {Array.from({ length: dots }, (_, k) => {
                        const side = k % 2 ? 1 : -1;
                        const ring = Math.ceil(k / 2);
                        return (
                          <circle
                            key={k}
                            cx={cx}
                            cy={mid + side * ring * STEP}
                            r={Math.min(R, colW * 0.38)}
                          />
                        );
                      })}
                    </g>
                  </motion.g>
                );
              })}

              <line
                x1={x(median)}
                x2={x(median)}
                y1={2}
                y2={plotH - 2}
                strokeWidth={2}
                strokeLinecap="round"
                className="stroke-foreground/70"
              />
              {threshold !== undefined && (
                <line
                  x1={x(threshold)}
                  x2={x(threshold)}
                  y1={0}
                  y2={plotH}
                  strokeWidth={1.5}
                  strokeDasharray="3 3"
                  className="stroke-negative"
                />
              )}

              <g fontSize="10" className="fill-muted-foreground">
                <text x={0} y={plotH + 16}>
                  {format(0)}
                </text>
                <text
                  x={x(median)}
                  y={plotH + 16}
                  textAnchor="middle"
                  className="fill-foreground"
                >
                  {format(median)}
                </text>
                {threshold !== undefined && (
                  <text
                    x={x(threshold)}
                    y={plotH + 16}
                    textAnchor="end"
                    className="fill-negative"
                  >
                    {format(threshold)}
                  </text>
                )}
              </g>

              {bins.map((bin, i) => (
                <rect
                  key={i}
                  x={i * colW}
                  y={0}
                  width={colW}
                  height={plotH}
                  fill="transparent"
                  onPointerEnter={() => bin.count && select(i, false)}
                />
              ))}
            </svg>

            <AnimatePresence>
              {active !== null && activeBin && (
                <motion.div
                  key="tip"
                  initial={fromKeyboard ? false : { opacity: 0, scale: 0.97 }}
                  animate={{ opacity: 1, scale: 1, transition: enter }}
                  exit={{ opacity: 0, transition: exit }}
                  className="pointer-events-none absolute top-0 z-10 rounded-xl bg-surface-raised px-3 py-2 text-xs"
                  style={{
                    left: Math.min(Math.max((active + 0.5) * colW + 10, 0), width - 132),
                    transformOrigin: "top left",
                  }}
                >
                  <p className="text-muted-foreground">
                    {activeBin.flagged ? (
                      thresholdLabel
                    ) : (
                      <span dir="ltr">
                        {format(activeBin.from)}–{format(activeBin.to)}
                      </span>
                    )}
                  </p>
                  <p className="font-mono text-foreground tabular-nums">
                    {count(activeBin.count)} ·{" "}
                    <span dir="ltr">
                      {((activeBin.count / Math.max(values.length, 1)) * 100).toFixed(1)}%
                    </span>
                  </p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="h-3 w-0.5 rounded-full bg-foreground/70"
              />
              {labels.median}{" "}
              <span dir="ltr" className="font-mono text-foreground">
                {format(median)}
              </span>
            </span>
            <span>
              {labels.p95}{" "}
              <span dir="ltr" className="font-mono text-foreground">
                {format(p95)}
              </span>
            </span>
            {threshold !== undefined && (
              <span className="flex items-center gap-1.5">
                <span aria-hidden="true" className="size-2 rounded-full bg-negative" />
                {thresholdLabel}{" "}
                <span dir="ltr" className="font-mono text-foreground tabular-nums">
                  {flagged} · {((flagged / Math.max(values.length, 1)) * 100).toFixed(1)}%
                </span>
              </span>
            )}
            {per > 1 && <span className="ms-auto">{labels.perDot(count(per))}</span>}
          </div>

          <p role="status" aria-live="polite" className="sr-only">
            {fromKeyboard && activeBin
              ? labels.range(
                  format(activeBin.from),
                  format(activeBin.to),
                  count(activeBin.count),
                )
              : ""}
          </p>
        </Panel>
      </Shell>
    </MotionConfig>
  );
}

const SKELETON_PLOT_H = MAX_ROWS * STEP + STEP;
const dotTexture =
  "radial-gradient(circle, color-mix(in oklab, var(--foreground) 14%, transparent) 1.7px, transparent 2.2px)";

function DotHistogramSkeleton({
  values,
  title,
  subtitle,
  threshold,
  thresholdLabel = "over limit",
  bins: binCount = 48,
  unit = "samples",
  labels: labelOverrides,
  className,
}: Omit<DotHistogramProps, "loading">) {
  const labels: DotHistogramLabels = {
    loading: "Loading distribution",
    count: (_, formatted) => `${formatted} ${unit}`,
    median: "Median",
    p95: "p95",
    perDot: (count) => `1 dot = ${count}`,
    summary: (count, median, p95) => `${count}, median ${median}, p95 ${p95}`,
    instructions: (title) => `${title}. Use arrow keys to read columns.`,
    range: (from, to, count) => `${from} to ${to}: ${count}`,
    ...labelOverrides,
  };
  const columns = Math.max(binCount, 1);
  // Stale samples decide only how tall the plot reserve is; their distribution
  // is never drawn. First-time loads use the tallest layout the chart can take.
  let plotH = SKELETON_PLOT_H;
  if (values) {
    const largest = values.length
      ? values.reduce((high, value) => Math.max(high, value), -Infinity)
      : 1;
    const top = Math.max(largest, threshold ? threshold * 1.04 : 0) || 1;
    const size =
      threshold && threshold < top
        ? threshold / Math.max(1, Math.round((columns * threshold) / top))
        : top / columns;
    const counts = Array.from({ length: columns }, () => 0);
    for (const value of values) {
      const index = Math.min(Math.floor(value / size), columns - 1);
      if (index >= 0) {
        counts[index]++;
      }
    }
    const peak = Math.max(1, ...counts);
    const per = Math.max(1, Math.ceil(peak / MAX_ROWS));
    const rows = Math.ceil(peak / per);
    plotH = Math.max(rows, 6) * STEP + STEP;
  }

  return (
    <Shell className={cn("max-w-2xl", className)}>
      <ShellHeader
        icon={ChartScatter}
        title={title}
        subtitle={subtitle}
        aside={<Skeleton className="h-4 w-16 rounded-full" />}
      />
      <SkeletonGroup label={labels.loading}>
        <Panel aria-hidden="true" className="p-4">
          <div
            dir="ltr"
            className="relative animate-pulse overflow-hidden rounded-md motion-reduce:animate-none"
            style={{ height: plotH + AXIS }}
          >
            {[0.25, 0.5, 0.75].map((at) => (
              <div
                key={at}
                className="absolute top-0 bottom-6 border-l border-dashed border-foreground/10"
                style={{ left: `${at * 100}%` }}
              />
            ))}
            <div
              className="absolute inset-x-0 top-0 flex items-center"
              style={{ height: plotH }}
            >
              {Array.from({ length: columns }, (_, i) => {
                const t = columns === 1 ? 0.5 : i / (columns - 1);
                const main = Math.exp(-(((t - 0.42) / 0.19) ** 2));
                const tail = 0.38 * Math.exp(-(((t - 0.84) / 0.09) ** 2));
                const envelope = Math.max(0.2, Math.min(1, main + tail));
                return (
                  <div
                    key={i}
                    className="mx-px flex-1 rounded-full"
                    style={{
                      height: `${Math.round((22 + envelope * 72) * 100) / 100}%`,
                      backgroundImage: dotTexture,
                      backgroundPosition: "center",
                      backgroundSize: `${STEP * 2}px ${STEP}px`,
                    }}
                  />
                );
              })}
            </div>
            <div className="absolute bottom-1 left-0 h-2 w-6 rounded-full bg-foreground/10" />
            <div className="absolute bottom-1 left-1/2 h-2 w-8 -translate-x-1/2 rounded-full bg-foreground/10" />
            {threshold !== undefined && (
              <div className="absolute right-8 bottom-1 h-2 w-8 rounded-full bg-foreground/10" />
            )}
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
            <div className="flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="h-3 w-0.5 rounded-full bg-foreground/70"
              />
              {labels.median}
              <Skeleton className="h-3 w-10" />
            </div>
            <div className="flex items-center gap-1.5">
              {labels.p95}
              <Skeleton className="h-3 w-10" />
            </div>
            {threshold !== undefined && (
              <div className="flex items-center gap-1.5">
                <span
                  aria-hidden="true"
                  className="size-2 rounded-full bg-foreground/15"
                />
                {thresholdLabel}
                <Skeleton className="h-3 w-14" />
              </div>
            )}
          </div>
        </Panel>
      </SkeletonGroup>
    </Shell>
  );
}
