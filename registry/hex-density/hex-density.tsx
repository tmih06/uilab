// uilab (https://uilab.tmih06.com) · MIT License
// Copyright (c) 2026 TUFFUI contributors
// Copyright (c) 2026 tmih06
"use client";

import { useLabels, useLocale } from "@/components/ui/i18n";
import { Hexagon } from "@phosphor-icons/react";
import { AnimatePresence, MotionConfig, motion, useReducedMotion } from "motion/react";
import { useLayoutEffect, useRef, useState } from "react";
import { Skeleton, SkeletonGroup } from "@/components/ui/loading-skeleton";
import { Panel, Shell, ShellHeader } from "@/components/ui/surface";
import { EASE_OUT, enter, exit } from "@/lib/motion-tokens";
import { legendRow } from "@/lib/recipes";
import { cn } from "@/lib/utils";

export type HexDensityAxis = {
  label?: string;
  /** Domain start. Defaults to the smallest value in `points`. */
  min?: number;
  /** Domain end. Defaults to the largest value in `points`. */
  max?: number;
  /** Formats axis labels and the tooltip. */
  format?: (value: number) => string;
};

export type HexDensityThreshold = {
  /** A y value. Points at or above it get the accent tone. */
  value: number;
  /** Shown on the line, e.g. “0.75 cut-off”. Defaults to the formatted value. */
  label?: string;
  /** What a point above the line means, e.g. “retrieved”. */
  above?: string;
  /** What a point below the line means, e.g. “dropped”. */
  below?: string;
};

export type HexDensityBin = {
  /** Grid position. Neighbours differ by one. */
  col: number;
  row: number;
  /** Data range the hexagon covers, clamped to the domain. */
  x: [number, number];
  y: [number, number];
  count: number;
  /** Whether the bin sits above the threshold line. */
  above: boolean;
};

export type HexDensitySkeletonOptions = {
  /** Number of hexagon placeholders before the real density cardinality is known. */
  count?: number;
};

export type HexDensityProps = {
  /** Raw [x, y] samples, e.g. one per retrieved chunk. Pass null while loading. */
  points: Array<[number, number]> | null;
  /** Force the skeleton while refetching, even when stale points are available. */
  loading?: boolean;
  /** Shape hints for the loading state. */
  skeleton?: HexDensitySkeletonOptions;
  x?: HexDensityAxis;
  y?: HexDensityAxis;
  /** Horizontal line that splits the plot into an accent and a muted half. */
  threshold?: HexDensityThreshold;
  /** Largest hexagon radius in px. It shrinks so ~26 columns always fit. */
  radius?: number;
  /** Colour of bins above the threshold (or of every bin without one). */
  tone?: string;
  /** What one point is called, plural: "chunks", "requests". */
  unit?: string;
  title: string;
  subtitle?: string;
  /** Replaces the point count on the right of the header. */
  aside?: React.ReactNode;
  onSelect?: (bin: HexDensityBin) => void;
  /** Your own UI strings, for translating. */
  labels?: Partial<HexDensityLabels>;
  /** BCP 47 locale for counts. */
  locale?: string;
  className?: string;
};

export type HexDensityLabels = {
  /** Screen-reader announcement while the chart is loading. */
  loading: string;
  /** A number of points. `formatted` is `count` already formatted. Defaults to "{count} {unit}". */
  count: (count: number, formatted: string) => string;
  /** Fallbacks when the threshold has no `above` / `below`. */
  above: string;
  below: string;
  /** Tooltip heading without a threshold. */
  bin: string;
  /** Callout on the densest hexagon. */
  densest: string;
  /** Ends of the shade legend. */
  fewer: string;
  more: string;
  /** Footer without a threshold. */
  binsPeak: (bins: number) => string;
  /** Screen-reader hint on the chart. */
  instructions: (title: string) => string;
  /** Screen-reader summary. `split` is set when a threshold line is drawn. */
  summary: (
    total: string,
    bins: number,
    densest: string | undefined,
    split?: { above: string; below: string; label: string },
  ) => string;
  /** Screen-reader reading of one hexagon. */
  reading: (
    side: string,
    x: [string, string],
    y: [string, string],
    count: string,
  ) => string;
};

/** Narrow an arbitrary string to a key the dictionary actually has. */
function isKeyOf<T extends object>(
  key: string,
  dict: T,
): key is Extract<keyof T, string> {
  return Object.hasOwn(dict, key);
}

const SQRT3 = Math.sqrt(3);
const COLUMNS = 26;
const TOP = 20;
const AXIS = 22;
const TIP_W = 184;
const STEPS = [0.2, 0.36, 0.54, 0.76, 1];

// Trig floats differ between server and client in the last digits; two
// decimals keep the markup identical.
const round = (n: number) => Math.round(n * 100) / 100;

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
  return [ref, width ?? 560, width !== null] as const;
}

/** Pointy-top hex grid: pixel position → the cell whose centre is nearest. */
function locate(px: number, py: number, r: number) {
  const dx = SQRT3 * r;
  const dy = 1.5 * r;
  const guess = Math.round(py / dy);
  let best = { col: 0, row: guess, d: Infinity };
  // The nearest centre is always in the closest row or one of its neighbours.
  for (let row = guess - 1; row <= guess + 1; row++) {
    const col = Math.round(px / dx - (row & 1) / 2);
    const d = ((col + (row & 1) / 2) * dx - px) ** 2 + (row * dy - py) ** 2;
    if (d < best.d) {
      best = { col, row, d };
    }
  }
  return { col: best.col, row: best.row };
}

function hexPath(r: number) {
  return (
    Array.from({ length: 6 }, (_, k) => {
      const a = (Math.PI / 3) * k - Math.PI / 2;
      return `${k ? "L" : "M"}${round(r * Math.cos(a))} ${round(r * Math.sin(a))}`;
    }).join("") + "Z"
  );
}

function extent(values: Array<number>) {
  if (!values.length) {
    return [0, 1] as const;
  }
  let lo = values[0];
  let hi = values[0];
  for (const v of values) {
    if (v < lo) {
      lo = v;
    }
    if (v > hi) {
      hi = v;
    }
  }
  return hi > lo ? ([lo, hi] as const) : ([lo - 0.5, hi + 0.5] as const);
}

function baseLabels(unit: string): HexDensityLabels {
  return {
    loading: "Loading density chart",
    count: (_, formatted) => `${formatted} ${unit}`,
    above: "Above",
    below: "Below",
    bin: "Bin",
    densest: "Densest bin",
    fewer: "Fewer",
    more: "More",
    binsPeak: (bins) => `${bins} bins · peak`,
    instructions: (title) => `${title}. Use arrow keys to move between bins.`,
    summary: (total, bins, densest, split) =>
      `${total} in ${bins} bins${densest ? `, densest bin ${densest}` : ""}${
        split ? `, ${split.above} and ${split.below} ${split.label}` : ""
      }`,
    reading: (side, x, y, count) =>
      `${side}: ${x[0]} to ${x[1]}, ${y[0]} to ${y[1]}, ${count}`,
  };
}

/**
 * Density of 2D points drawn as a hexagon grid: every hexagon counts the
 * points that fall inside it, and fills deeper the more it holds. A dashed
 * threshold line splits the plot into an accent half and a muted half, so
 * “how many made the cut, and where do they cluster” reads at a glance.
 */
export function HexDensity({
  points,
  loading = false,
  skeleton,
  ...props
}: HexDensityProps) {
  if (loading || points === null) {
    return <HexDensitySkeleton {...props} points={points} skeleton={skeleton} />;
  }
  return <HexDensityLoaded {...props} points={points} />;
}

function HexDensityLoaded({
  points,
  x: xAxis = {},
  y: yAxis = {},
  threshold,
  radius = 11,
  tone = "var(--brand)",
  unit = "points",
  title,
  subtitle,
  aside,
  onSelect,
  labels: labelOverrides,
  locale: localeProp,
  className,
}: Omit<HexDensityProps, "points" | "loading" | "skeleton"> & {
  points: Array<[number, number]>;
}) {
  const locale = useLocale(localeProp);
  const labels: HexDensityLabels = useLabels(
    "hex-density",
    baseLabels(unit),
    labelOverrides,
  );
  const count = (n: number) => labels.count(n, String(n));
  const countLocal = (n: number) => labels.count(n, n.toLocaleString(locale));
  const reduce = useReducedMotion();
  const [ref, width, measured] = useWidth();
  const [active, setActive] = useState<string | null>(null);
  const [fromKeyboard, setFromKeyboard] = useState(false);

  const fx = xAxis.format ?? ((v: number) => `${+v.toFixed(2)}`);
  const fy = yAxis.format ?? ((v: number) => `${+v.toFixed(2)}`);
  const [x0, x1] = [
    xAxis.min ?? extent(points.map((p) => p[0]))[0],
    xAxis.max ?? extent(points.map((p) => p[0]))[1],
  ];
  const [y0, y1] = [
    yAxis.min ?? extent(points.map((p) => p[1]))[0],
    yAxis.max ?? extent(points.map((p) => p[1]))[1],
  ];

  // The radius shrinks on narrow screens so the grid keeps its resolution.
  const r = round(Math.max(3.5, Math.min(radius, width / (COLUMNS * SQRT3 + 4))));
  // A hexagon can poke up to two radii past the point it holds.
  const pad = 2 * r;
  const plotW = Math.max(width - pad * 2, 40);
  const plotH = Math.round(Math.min(Math.max(plotW * 0.42, 168), 260));
  const toPx = (v: number) => ((v - x0) / (x1 - x0 || 1)) * plotW;
  const toPy = (v: number) => plotH - ((v - y0) / (y1 - y0 || 1)) * plotH;
  const fromPx = (px: number) => x0 + (px / plotW) * (x1 - x0);
  const fromPy = (py: number) => y1 - (py / plotH) * (y1 - y0);

  const split =
    threshold && threshold.value > y0 && threshold.value < y1 ? threshold : undefined;
  const lineY = split ? toPy(split.value) : 0;
  // Shift the grid so the line runs through the middle of the zigzag between
  // two rows: then every hexagon is wholly above or below it.
  const dy = 1.5 * r;
  const shift = split ? (((lineY - 0.75 * r) % dy) + dy) % dy : 0;
  const cell = (px: number, py: number) => locate(px, py - shift, r);

  const map = new Map<string, HexDensityBin & { cx: number; cy: number; key: string }>();
  let above = 0;
  for (const [vx, vy] of points) {
    if (vx < x0 || vx > x1 || vy < y0 || vy > y1) {
      continue;
    }
    const px = toPx(vx);
    let py = toPy(vy);
    const up = split ? vy >= split.value : true;
    // A point a hair from the line could land in the row across it; nudge it
    // back to its own side so counts match the colours.
    if (split) {
      py = up ? Math.min(py, lineY - 0.3 * r) : Math.max(py, lineY + 0.3 * r);
    }
    if (split && up) {
      above++;
    }
    const { col, row } = cell(px, py);
    const key = `${col}:${row}`;
    const bin = map.get(key);
    if (bin) {
      bin.count++;
      continue;
    }
    const cx = round((col + (row & 1) / 2) * SQRT3 * r);
    const cy = round(row * dy + shift);
    map.set(key, {
      key,
      col,
      row,
      cx,
      cy,
      count: 1,
      above: up,
      x: [
        Math.max(x0, fromPx(cx - (SQRT3 * r) / 2)),
        Math.min(x1, fromPx(cx + (SQRT3 * r) / 2)),
      ],
      y: [Math.max(y0, fromPy(cy + r)), Math.min(y1, fromPy(cy - r))],
    });
  }
  const bins = [...map.values()].sort((a, b) => a.row - b.row || a.col - b.col);
  const total = bins.reduce((sum, b) => sum + b.count, 0);
  const below = total - (split ? above : total);
  const peak = Math.max(1, ...bins.map((b) => b.count));
  const densest = bins.reduce<(typeof bins)[number] | undefined>(
    (best, b) => (!best || b.count > best.count ? b : best),
    undefined,
  );
  // Runners-up get the same outline, so a cluster reads as a cluster.
  const marked = new Set(
    [...bins]
      .sort((a, b) => b.count - a.count)
      .slice(0, 4)
      .filter((b) => b.count >= peak * 0.85)
      .map((b) => b.key),
  );
  const markColor = tone.includes("--brand") ? "var(--foreground)" : "var(--brand)";
  const level = (count: number) =>
    STEPS[
      Math.min(STEPS.length - 1, Math.ceil(Math.sqrt(count / peak) * STEPS.length) - 1)
    ];

  // One fading group per column, staggered left to right.
  const columns = new Map<number, typeof bins>();
  for (const b of bins) {
    const c = Math.round(b.cx / ((SQRT3 * r) / 2));
    columns.set(c, [...(columns.get(c) ?? []), b]);
  }
  const maxColumn = Math.max(1, ...columns.keys());

  const activeBin = active === null ? undefined : map.get(active);
  const path = hexPath(r * 0.9);
  const height = TOP + plotH + pad * 2 + AXIS;

  const select = (key: string | null, keyboard: boolean) => {
    setFromKeyboard(keyboard);
    setActive(key);
    const bin = key === null ? undefined : map.get(key);
    if (bin) {
      onSelect?.({
        col: bin.col,
        row: bin.row,
        x: bin.x,
        y: bin.y,
        count: bin.count,
        above: bin.above,
      });
    }
  };

  const onPointerMove = (event: React.PointerEvent<SVGSVGElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const { col, row } = cell(
      event.clientX - rect.left - pad,
      event.clientY - rect.top - TOP - pad,
    );
    const key = `${col}:${row}`;
    if (key !== active) {
      select(map.has(key) ? key : null, false);
    }
  };

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (!bins.length) {
      return;
    }
    if (event.key === "Escape") {
      return select(null, true);
    }
    // Non-empty bins always have a densest bin; the length guard above proves it.
    const from = activeBin ?? densest;
    if (from === undefined) {
      return;
    }
    const dirs = {
      ArrowRight: [1, 0],
      ArrowLeft: [-1, 0],
      ArrowDown: [0, 1],
      ArrowUp: [0, -1],
    } satisfies Record<string, [number, number]>;
    let next: string | undefined;
    if (event.key === "Home") {
      next = bins[0].key;
    } else if (event.key === "End") {
      const last = bins.at(-1);
      if (last === undefined) {
        return;
      }
      next = last.key;
    } else if (isKeyOf(event.key, dirs)) {
      if (!activeBin) {
        next = from.key;
      } else {
        // Nearest filled bin in that direction, preferring the same row or column.
        const [ux, uy] = dirs[event.key];
        let best = Infinity;
        for (const b of bins) {
          const along = (b.cx - from.cx) * ux + (b.cy - from.cy) * uy;
          if (along <= 1) {
            continue;
          }
          const across = Math.abs((b.cx - from.cx) * uy - (b.cy - from.cy) * ux);
          const score = along + across * 3;
          if (score < best) {
            best = score;
            next = b.key;
          }
        }
        next ??= from.key;
      }
    } else {
      return;
    }
    event.preventDefault();
    select(next, true);
  };

  const share = (n: number) => `${((n / Math.max(total, 1)) * 100).toFixed(1)}%`;
  const sideLabel = (bin: HexDensityBin) =>
    split
      ? bin.above
        ? (split.above ?? labels.above)
        : (split.below ?? labels.below)
      : labels.bin;
  const tipBelow = activeBin ? activeBin.cy < 64 : false;
  const callout = densest && !activeBin;

  return (
    <MotionConfig reducedMotion="user">
      <Shell className={cn("max-w-2xl", className)}>
        <ShellHeader
          icon={Hexagon}
          title={title}
          subtitle={subtitle}
          aside={
            aside ?? (
              <span className="font-mono text-xs text-muted-foreground tabular-nums">
                {countLocal(total)}
              </span>
            )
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
            {/* Axes keep their direction in every language; labels keep their own. */}
            <svg
              direction="ltr"
              key={measured ? "measured" : "guess"}
              visibility={measured ? undefined : "hidden"}
              role="img"
              aria-label={labels.summary(
                count(total),
                bins.length,
                densest ? count(densest.count) : undefined,
                split && {
                  above: `${above} ${split.above ?? labels.above.toLowerCase()}`,
                  below: `${below} ${split.below ?? labels.below.toLowerCase()}`,
                  label: split.label ?? fy(split.value),
                },
              )}
              width={width}
              height={height}
              className="block overflow-visible [&_text]:[unicode-bidi:plaintext]"
              onPointerMove={onPointerMove}
              onPointerLeave={() => !fromKeyboard && select(null, false)}
            >
              <g style={{ fontSize: 10 }} className="fill-muted-foreground">
                <text x={0} y={12}>
                  {yAxis.label ? `${yAxis.label} ` : ""}
                  <tspan className="font-mono">↑ {fy(y1)}</tspan>
                </text>
                <text
                  x={width}
                  y={12}
                  style={{ textAnchor: "end" }}
                  className="font-mono"
                >
                  {fy(y0)} ↓
                </text>
              </g>

              <g transform={`translate(${pad} ${TOP + pad})`}>
                {[...columns].map(([c, group]) => (
                  <motion.g
                    key={c}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{
                      duration: 0.28,
                      ease: EASE_OUT,
                      delay: reduce ? 0 : (Math.max(c, 0) / maxColumn) * 0.3,
                    }}
                  >
                    {group.map((b) => {
                      const lit = !split || b.above;
                      const isActive = b.key === active;
                      return (
                        <path
                          key={b.key}
                          d={path}
                          transform={`translate(${b.cx} ${b.cy})`}
                          // Style, not attributes, so new batches ease into their shade
                          // and fresh bins fade in instead of popping.
                          style={{
                            fill: lit ? tone : "currentColor",
                            fillOpacity: level(b.count) * (lit ? 1 : 0.42),
                          }}
                          stroke={
                            isActive
                              ? "var(--foreground)"
                              : marked.has(b.key)
                                ? markColor
                                : "none"
                          }
                          strokeWidth={isActive ? 2 : 1.5}
                          strokeLinejoin="round"
                          className={cn(
                            "text-foreground transition-[opacity,fill-opacity,fill] duration-200 ease-ui-out starting:opacity-0",
                            active !== null && !isActive && "opacity-55",
                            fromKeyboard && "duration-0",
                          )}
                        />
                      );
                    })}
                  </motion.g>
                ))}

                {split && (
                  <line
                    x1={-pad}
                    x2={plotW + pad}
                    y1={round(lineY)}
                    y2={round(lineY)}
                    strokeWidth={1}
                    strokeDasharray="3 4"
                    className="pointer-events-none stroke-foreground/45"
                  />
                )}
              </g>

              <g style={{ fontSize: 10 }} className="fill-muted-foreground">
                <text x={0} y={height - 6} className="font-mono">
                  {fx(x0)}
                </text>
                {xAxis.label && (
                  <text x={width / 2} y={height - 6} style={{ textAnchor: "middle" }}>
                    {xAxis.label} →
                  </text>
                )}
                <text
                  x={width}
                  y={height - 6}
                  style={{ textAnchor: "end" }}
                  className="font-mono"
                >
                  {fx(x1)}
                </text>
              </g>
            </svg>

            {/* Pinned to the plot's right end, which stays on the right in RTL too. */}
            {split && (
              <span
                dir="auto"
                className="pointer-events-none absolute right-0 -translate-y-1/2 rounded-full bg-surface-raised px-2 py-0.5 font-mono text-[0.625rem] text-foreground tabular-nums"
                style={{ top: TOP + pad + lineY }}
              >
                {split.label ?? fy(split.value)}
              </span>
            )}

            <AnimatePresence>
              {callout && (
                <motion.span
                  key="callout"
                  initial={{ opacity: 0 }}
                  animate={{
                    opacity: 1,
                    transition: { ...enter, delay: reduce ? 0 : 0.35 },
                  }}
                  exit={{ opacity: 0, transition: exit }}
                  className="pointer-events-none absolute z-10 -translate-y-full rounded-full bg-surface-raised px-2.5 py-1 text-[0.6875rem] whitespace-nowrap text-muted-foreground"
                  style={{
                    top: Math.max(TOP + pad + densest.cy - r - 4, 26),
                    left: Math.min(Math.max(pad + densest.cx - 64, 0), width - 150),
                  }}
                >
                  {labels.densest} ·{" "}
                  <span className="font-mono text-foreground tabular-nums">
                    {countLocal(densest.count)}
                  </span>
                </motion.span>
              )}
            </AnimatePresence>

            <AnimatePresence>
              {activeBin && (
                <motion.div
                  key="tip"
                  initial={fromKeyboard ? false : { opacity: 0, scale: 0.97 }}
                  animate={{ opacity: 1, scale: 1, transition: enter }}
                  exit={{ opacity: 0, transition: exit }}
                  className="pointer-events-none absolute z-20 rounded-xl bg-surface-raised px-3 py-2 text-xs"
                  style={{
                    width: Math.min(TIP_W, width),
                    left: Math.min(
                      Math.max(pad + activeBin.cx - TIP_W / 2, 0),
                      Math.max(width - TIP_W, 0),
                    ),
                    top: TOP + pad + activeBin.cy + (tipBelow ? r + 6 : -r - 6),
                    y: tipBelow ? 0 : "-100%",
                    transformOrigin: tipBelow ? "top center" : "bottom center",
                  }}
                >
                  <p className="text-muted-foreground first-letter:uppercase">
                    {sideLabel(activeBin)}
                  </p>
                  <p className="font-mono text-foreground tabular-nums">
                    <span dir="ltr">
                      {fx(activeBin.x[0])}–{fx(activeBin.x[1])}
                    </span>
                  </p>
                  <p className="font-mono text-foreground tabular-nums">
                    <span dir="ltr">
                      {fy(activeBin.y[0])}–{fy(activeBin.y[1])}
                    </span>
                  </p>
                  <p className="mt-1 font-mono text-foreground tabular-nums">
                    {countLocal(activeBin.count)} ·{" "}
                    <span dir="ltr">{share(activeBin.count)}</span>
                  </p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <div className={legendRow}>
            {split ? (
              <>
                <span className="flex items-center gap-1.5">
                  <span
                    aria-hidden="true"
                    className="size-2 rounded-full"
                    style={{ background: tone }}
                  />
                  <span className="first-letter:uppercase">
                    {split.above ?? labels.above}
                  </span>
                  <span dir="ltr" className="font-mono text-foreground tabular-nums">
                    {above.toLocaleString(locale)} · {share(above)}
                  </span>
                </span>
                <span className="flex items-center gap-1.5">
                  <span
                    aria-hidden="true"
                    className="size-2 rounded-full bg-foreground/35"
                  />
                  <span className="first-letter:uppercase">
                    {split.below ?? labels.below}
                  </span>
                  <span dir="ltr" className="font-mono text-foreground tabular-nums">
                    {below.toLocaleString(locale)} · {share(below)}
                  </span>
                </span>
              </>
            ) : (
              <span>
                {labels.binsPeak(bins.length)}{" "}
                <span className="font-mono text-foreground tabular-nums">{peak}</span>
              </span>
            )}
            <span aria-hidden="true" className="ms-auto flex items-center gap-1">
              {labels.fewer}
              {STEPS.map((s) => (
                <svg key={s} width="9" height="10" viewBox="-5 -5.5 10 11">
                  <path d={hexPath(5)} fill={tone} fillOpacity={s} />
                </svg>
              ))}
              {labels.more}
            </span>
          </div>

          <p role="status" aria-live="polite" className="sr-only">
            {fromKeyboard && activeBin
              ? labels.reading(
                  sideLabel(activeBin),
                  [fx(activeBin.x[0]), fx(activeBin.x[1])],
                  [fy(activeBin.y[0]), fy(activeBin.y[1])],
                  count(activeBin.count),
                )
              : ""}
          </p>
        </Panel>
      </Shell>
    </MotionConfig>
  );
}

const skeletonHexes = (count: number) => {
  const rows = 6;
  const base = Math.floor(count / rows);
  const extra = count % rows;
  return Array.from({ length: count }, (_, i) => {
    const row = i % rows;
    const rowCount = base + (row < extra ? 1 : 0);
    const col = Math.floor(i / rows);
    const step = 440 / Math.max(rowCount, 1);
    return {
      x: 52 + step * (col + 0.5) + (row % 2) * step * 0.25,
      y: 58 + row * 27,
    };
  });
};

function HexDensitySkeleton({
  points,
  threshold,
  radius = 11,
  unit = "points",
  title,
  subtitle,
  aside,
  skeleton,
  labels: labelOverrides,
  className,
}: Omit<HexDensityProps, "loading">) {
  const labels: HexDensityLabels = useLabels(
    "hex-density",
    baseLabels(unit),
    labelOverrides,
  );
  const count = Math.max(12, skeleton?.count ?? Math.min(points?.length ?? 72, 108));
  const hexes = skeletonHexes(count);
  const hexR = Math.max(5, Math.min(radius * 0.8, 10));
  const path = hexPath(hexR);
  const footerGroups = threshold ? 2 : 1;

  return (
    <Shell className={cn("max-w-2xl", className)}>
      <ShellHeader
        icon={Hexagon}
        title={title}
        subtitle={subtitle}
        aside={<Skeleton className={cn("h-4 w-16", aside && "h-6 w-20 rounded-full")} />}
      />
      <SkeletonGroup label={labels.loading}>
        <Panel aria-hidden="true" className="p-4">
          <div dir="ltr" className="relative h-[17.5rem]">
            <svg
              aria-hidden="true"
              viewBox="0 0 560 280"
              preserveAspectRatio="none"
              className="block size-full animate-pulse text-foreground/[0.08] motion-reduce:animate-none"
            >
              {hexes.map(({ x, y }) => (
                <path
                  key={`${x}:${y}`}
                  d={path}
                  transform={`translate(${x} ${y})`}
                  fill="currentColor"
                />
              ))}
              <line
                x1={28}
                x2={532}
                y1={246}
                y2={246}
                stroke="currentColor"
                strokeWidth={1}
                className="opacity-70"
              />
            </svg>
            <Skeleton className="absolute top-0 left-0 h-2.5 w-20" />
            <Skeleton className="absolute top-0 right-0 h-2.5 w-12" />
            <Skeleton className="absolute bottom-0 left-0 h-2.5 w-12" />
            <Skeleton className="absolute bottom-0 left-1/2 h-2.5 w-20 -translate-x-1/2" />
            <Skeleton className="absolute right-0 bottom-0 h-2.5 w-12" />
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
            {Array.from({ length: footerGroups }, (_, i) => (
              <span key={i} className="flex items-center gap-1.5">
                <Skeleton className="size-2 rounded-full" />
                <Skeleton className="h-3 w-24" />
              </span>
            ))}
            <span aria-hidden="true" className="ms-auto flex items-center gap-1">
              <Skeleton className="h-3 w-8" />
              {STEPS.map((step) => (
                <svg key={step} width="9" height="10" viewBox="-5 -5.5 10 11">
                  <path d={hexPath(5)} className="fill-foreground/[0.08]" />
                </svg>
              ))}
              <Skeleton className="h-3 w-8" />
            </span>
          </div>
        </Panel>
      </SkeletonGroup>
    </Shell>
  );
}
