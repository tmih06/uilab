// uilab (https://uilab.tmih06.com) · MIT License
// Copyright (c) 2026 TUFFUI contributors
// Copyright (c) 2026 tmih06
"use client";

import { useLabels } from "@/components/ui/i18n";
import { Polygon } from "@phosphor-icons/react";
import { AnimatePresence, MotionConfig, motion, useReducedMotion } from "motion/react";
import { useId, useLayoutEffect, useRef, useState } from "react";
import { Skeleton, SkeletonGroup } from "@/components/ui/loading-skeleton";
import { Panel, Shell, ShellHeader } from "@/components/ui/surface";
import { EASE_OUT, enter, exit } from "@/lib/motion-tokens";
import { legendRow } from "@/lib/recipes";
import { cn } from "@/lib/utils";

export type RadarSeries = {
  id: string;
  label: string;
  /** One value per axis, on the `0…max` scale. */
  values: Array<number>;
  /** Any CSS color. Defaults to the brand color. */
  color?: string;
};

export type RadarMember = {
  id: string;
  /** Short label drawn in the tooltip and legend, e.g. initials. */
  label: string;
  /** Full name for screen readers. Defaults to `label`. */
  name?: string;
  /** One value per axis, on the `0…max` scale. */
  values: Array<number>;
  /** Any CSS color. Defaults to a categorical palette. */
  color?: string;
};

export type RadarChartSkeletonOptions = {
  /** Number of axis placeholders before the axis cardinality is known. */
  count?: number;
};

export type RadarChartProps = {
  /** One label per axis, clockwise from the top. Five to eight read best. Pass null while loading. */
  axes: Array<string> | null;
  /** Top of the scale; the outer ring. */
  max: number;
  /** The filled polygon, e.g. a team average. Pass null while loading. */
  series: RadarSeries | null;
  /** Force the skeleton while refetching, even when stale data is available. */
  loading?: boolean;
  /** Shape hints for the loading state. */
  skeleton?: RadarChartSkeletonOptions;
  /** A dashed polygon to measure against, e.g. the bar for a level. */
  baseline?: { label: string; values: Array<number> } | null;
  /** Individual values drawn as dots on each spoke, without polygons. */
  members?: Array<RadarMember> | null;
  title: string;
  subtitle?: string;
  /** Number in the header and the line next to it. */
  headline?: { value: string; caption?: string } | null;
  format?: (value: number) => string;
  onSelect?: (axis: number) => void;
  /** Your own UI strings, for translating. */
  labels?: Partial<RadarChartLabels>;
  className?: string;
};

export type RadarChartLabels = {
  /** Screen-reader announcement while the chart is loading. */
  loading: string;
  /** First column of the screen-reader table. */
  axis: string;
  /** Screen-reader hint on the chart. */
  instructions: (title: string) => string;
  /** Screen-reader summary. `values` is "axis value" pairs, joined. */
  summary: (title: string, series: string, values: string, strongest: string) => string;
};

const defaultLabels: RadarChartLabels = {
  loading: "Loading radar chart",
  axis: "Axis",
  instructions: (title) => `${title}. Use arrow keys to read each axis.`,
  summary: (title, series, values, strongest) =>
    `${title}: ${series} ${values}. Strongest on ${strongest}.`,
};

const GAP = 12;
const LINE = 16;
const PAD = 6;
const MAX_R = 124;
const MIN_R = 48;
const TIP = 196;
const palette = ["var(--brand)", "#1a9e8c", "#bf5af2", "#b8862b"];

/** Narrow an arbitrary string to a key the dictionary actually has. */
function isKeyOf<T extends object>(
  key: string,
  dict: T,
): key is Extract<keyof T, string> {
  return Object.hasOwn(dict, key);
}

const round = (n: number) => Math.round(n * 100) / 100;

// Rough text widths at 12px, so labels can be fitted before they render.
const sansW = (s: string) => s.length * 6.3;
const WRAP = 84;
const monoW = (s: string) => s.length * 7.3;

function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  // null until measured: the chart draws once at its real width, so entrance
  // animations don't tween from a guessed size.
  const [width, setWidth] = useState<number | null>(null);
  const [rtl, setRtl] = useState(false);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) {
      return;
    }
    setRtl(getComputedStyle(el).direction === "rtl");
    setWidth(el.getBoundingClientRect().width);
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return [ref, width ?? 400, width !== null, rtl] as const;
}

/**
 * A polygon over a handful of axes on a fixed scale. One filled series, an
 * optional dashed bar to beat, and every member as a dot on each spoke — so
 * the average and the spread read at once.
 */
export function RadarChart({
  axes,
  series,
  loading = false,
  skeleton,
  ...props
}: RadarChartProps) {
  if (loading || axes === null || series === null) {
    return (
      <RadarChartSkeleton {...props} axes={axes} series={series} skeleton={skeleton} />
    );
  }
  return <RadarChartLoaded {...props} axes={axes} series={series} />;
}

function RadarChartLoaded({
  axes,
  max,
  series,
  baseline,
  members: inputMembers = [],
  title,
  subtitle,
  headline,
  format = (v) => v.toFixed(1),
  onSelect,
  labels: labelOverrides,
  className,
}: Omit<RadarChartProps, "axes" | "series" | "loading" | "skeleton"> & {
  axes: Array<string>;
  series: RadarSeries;
}) {
  const members = inputMembers ?? [];
  const labels = useLabels("radar-chart", defaultLabels, labelOverrides);
  const reduce = useReducedMotion();
  const id = useId();
  const [ref, width, measured, rtl] = useWidth();
  const [active, setActive] = useState<number | null>(null);
  const [fromKeyboard, setFromKeyboard] = useState(false);

  const n = axes.length;
  const brand = series.color ?? "var(--brand)";
  const people = members.map((m, i) => ({
    ...m,
    color: m.color ?? palette[i % palette.length],
  }));
  const angles = axes.map((_, i) => {
    const a = (i / Math.max(n, 1)) * 2 * Math.PI;
    return { dx: Math.sin(a), dy: -Math.cos(a) };
  });
  const values = axes.map((_, i) => format(series.values[i] ?? 0));

  // Narrow cards wrap names by word and put the value on its own line.
  const wrapped = axes.map((label) =>
    label.split(" ").reduce<Array<string>>((acc, word) => {
      const last = acc.at(-1);
      if (last && sansW(`${last} ${word}`) <= WRAP) {
        acc[acc.length - 1] = `${last} ${word}`;
      } else {
        acc.push(word);
      }
      return acc;
    }, []),
  );

  // Fit the radius so every label stays inside the card.
  const fit = (stacked: boolean) =>
    Math.min(
      MAX_R,
      ...angles.map(({ dx }, i) => {
        const w = stacked
          ? Math.max(...wrapped[i].map(sansW), monoW(values[i]))
          : sansW(axes[i]) + 4 + monoW(values[i]);
        if (Math.abs(dx) < 0.15) {
          return (width / 2 - PAD) * 2 >= w ? MAX_R : MIN_R;
        }
        return (width / 2 - w - PAD) / Math.abs(dx) - GAP;
      }),
    );
  const stacked = fit(false) < 96 && fit(true) > fit(false);
  const R = Math.max(MIN_R, Math.floor(fit(stacked)));
  const lines = axes.map((_, i) => (stacked ? wrapped[i].length + 1 : 1));

  // Vertical room each label needs past the polygon, above and below.
  const reach = (side: 1 | -1) =>
    Math.max(
      R,
      ...angles.map(({ dx, dy }, i) => {
        const d = (R + GAP) * dy * side;
        return Math.abs(dx) < 0.15
          ? d + (d > 0 ? lines[i] * LINE : 0)
          : d + (lines[i] * LINE) / 2;
      }),
    );
  const top = reach(-1) + PAD;
  const height = Math.ceil(top + reach(1) + PAD);
  const cx = round(width / 2);
  const cy = round(top);

  const at = (i: number, r: number) =>
    [round(cx + r * angles[i].dx), round(cy + r * angles[i].dy)] as const;
  const scale = (v: number) => (Math.min(Math.max(v, 0), max) / max) * R;
  const shape = (vals: Array<number>, k = 1) =>
    axes
      .map((_, i) => {
        const [x, y] = at(i, scale(vals[i] ?? 0) * k);
        return `${i ? "L" : "M"}${x} ${y}`;
      })
      .join("") + "Z";
  const ring = (r: number) => shape(axes.map(() => r));

  const steps = Number.isInteger(max) && max <= 10 ? max : 4;
  const rings = Array.from({ length: steps }, (_, k) => ((k + 1) / steps) * max);

  // Members on the same value sit side by side across the spoke.
  const dots = axes.flatMap((_, i) => {
    const groups = new Map<number, typeof people>();
    for (const m of people) {
      const v = m.values[i] ?? 0;
      groups.set(v, [...(groups.get(v) ?? []), m]);
    }
    return [...groups].flatMap(([v, group]) =>
      group.map((m, k) => {
        const [x, y] = at(i, scale(v));
        const off = (k - (group.length - 1) / 2) * 7;
        return {
          key: `${m.id}-${i}`,
          axis: i,
          color: m.color,
          x: round(x - angles[i].dy * off),
          y: round(y + angles[i].dx * off),
        };
      }),
    );
  });

  const select = (index: number | null, keyboard: boolean) => {
    setFromKeyboard(keyboard);
    setActive(index);
    if (index !== null) {
      onSelect?.(index);
    }
  };

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (!n) {
      return;
    }
    const keys = {
      ArrowRight: (active ?? -1) + 1,
      ArrowDown: (active ?? -1) + 1,
      ArrowLeft: (active ?? n) - 1,
      ArrowUp: (active ?? n) - 1,
      Home: 0,
      End: n - 1,
    } satisfies Record<string, number>;
    if (event.key === "Escape") {
      return select(null, true);
    }
    if (!isKeyOf(event.key, keys)) {
      return;
    }
    event.preventDefault();
    select((keys[event.key] + n) % n, true);
  };

  const wedge = (i: number) => {
    const far = R + GAP + 160;
    const half = Math.PI / Math.max(n, 1);
    const a = (i / Math.max(n, 1)) * 2 * Math.PI;
    const p = (t: number) =>
      `${round(cx + far * Math.sin(t))} ${round(cy - far * Math.cos(t))}`;
    return `M${cx} ${cy}L${p(a - half)}L${p(a)}L${p(a + half)}Z`;
  };

  const best = axes.length
    ? axes[series.values.indexOf(Math.max(...series.values.slice(0, n)))]
    : "";
  const tip = active === null ? null : at(active, scale(series.values[active] ?? 0));
  const memberLine = (i: number) =>
    people.map((m) => `${m.label} ${format(m.values[i] ?? 0)}`).join(" · ");

  return (
    <MotionConfig reducedMotion="user">
      <Shell className={cn("max-w-xl", className)}>
        <ShellHeader
          icon={Polygon}
          title={title}
          subtitle={subtitle}
          aside={
            headline && (
              <p className="flex items-baseline gap-1.5">
                <span className="text-xl font-medium tracking-tight tabular-nums">
                  {headline.value}
                </span>
                {headline.caption && (
                  <span className="text-xs text-muted-foreground">
                    {headline.caption}
                  </span>
                )}
              </p>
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
            {/* Clockwise in every language; labels keep their own direction. */}
            <svg
              direction="ltr"
              key={measured ? "measured" : "guess"}
              visibility={measured ? undefined : "hidden"}
              role="img"
              aria-label={labels.summary(
                title,
                series.label,
                axes.map((a, i) => `${a} ${values[i]}`).join(", "),
                best,
              )}
              width={width}
              height={height}
              className="block overflow-visible [&_text]:[unicode-bidi:plaintext]"
              onPointerLeave={() => select(null, false)}
            >
              <defs>
                <pattern
                  id={`${id}-grain`}
                  width={8}
                  height={8}
                  patternUnits="userSpaceOnUse"
                >
                  <circle cx={4} cy={4} r={0.75} className="fill-foreground/15" />
                </pattern>
              </defs>

              <path d={ring(max)} fill={`url(#${id}-grain)`} />
              {rings.map((r) => (
                <path
                  key={r}
                  d={ring(r)}
                  fill="none"
                  className="stroke-foreground/10"
                  strokeLinejoin="round"
                />
              ))}
              {axes.map((_, i) => {
                const [x, y] = at(i, R);
                return (
                  <line
                    key={i}
                    x1={cx}
                    y1={cy}
                    x2={x}
                    y2={y}
                    className={cn(
                      "transition-[stroke] duration-150",
                      active === i ? "stroke-foreground/30" : "stroke-foreground/10",
                      fromKeyboard && "duration-0",
                    )}
                  />
                );
              })}

              {baseline && (
                <path
                  d={shape(baseline.values)}
                  fill="none"
                  className="stroke-foreground/45"
                  strokeWidth={1.25}
                  strokeDasharray="4 4"
                  strokeLinejoin="round"
                />
              )}

              <motion.path
                initial={{ d: shape(series.values, 0.9), opacity: 0 }}
                animate={{ d: shape(series.values), opacity: 1 }}
                transition={{ duration: 0.3, ease: EASE_OUT }}
                style={{ fill: brand, stroke: brand }}
                fillOpacity={0.2}
                strokeWidth={1.75}
                strokeLinejoin="round"
              />

              <motion.g
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.25, ease: EASE_OUT, delay: reduce ? 0 : 0.15 }}
              >
                {dots.map((d) => (
                  <circle
                    key={d.key}
                    cx={d.x}
                    cy={d.y}
                    r={3}
                    style={{ fill: d.color }}
                    className={cn(
                      "transition-opacity duration-150",
                      active !== null && active !== d.axis && "opacity-35",
                      fromKeyboard && "duration-0",
                    )}
                  />
                ))}
                {axes.map((_, i) => {
                  const [x, y] = at(i, scale(series.values[i] ?? 0));
                  return active === i ? (
                    <circle key={i} cx={x} cy={y} r={5} className="fill-foreground" />
                  ) : (
                    <circle key={i} cx={x} cy={y} r={3.5} style={{ fill: brand }} />
                  );
                })}
              </motion.g>

              {axes.map((label, i) => {
                const { dx, dy } = angles[i];
                const [x, y] = at(i, R + GAP);
                const middle = Math.abs(dx) < 0.15;
                const anchor = middle ? "middle" : dx > 0 ? "start" : "end";
                // Top labels grow upward, bottom ones downward, side ones center.
                const first = middle
                  ? dy < 0
                    ? -(lines[i] - 1) * LINE
                    : LINE * 0.5
                  : (-(lines[i] - 1) * LINE) / 2;
                const on = active === i;
                const valueClass = cn(
                  "font-mono tabular-nums",
                  on ? "fill-foreground" : "fill-muted-foreground",
                );
                return (
                  <text
                    key={i}
                    x={x}
                    y={round(y + first)}
                    dy={middle && dy < 0 ? 0 : "0.32em"}
                    style={{ fontSize: 12, textAnchor: anchor }}

                    className={cn(
                      "transition-[fill] duration-150",
                      on ? "fill-foreground" : "fill-muted-foreground",
                      fromKeyboard && "duration-0",
                    )}
                  >
                    {stacked ? (
                      <>
                        {wrapped[i].map((line, k) => (
                          <tspan key={k} x={x} dy={k ? LINE : undefined}>
                            {line}
                          </tspan>
                        ))}
                        <tspan x={x} dy={LINE} className={valueClass}>
                          {values[i]}
                        </tspan>
                      </>
                    ) : rtl ? (
                      // Right to left, the value reads after the name, on its left.
                      <>
                        <tspan className={valueClass}>{values[i]}</tspan>
                        {`\u00a0${label}`}
                      </>
                    ) : (
                      <>
                        {label}
                        <tspan dx={4} className={valueClass}>
                          {values[i]}
                        </tspan>
                      </>
                    )}
                  </text>
                );
              })}

              {axes.map((_, i) => (
                <path
                  key={i}
                  d={wedge(i)}
                  fill="transparent"
                  onPointerEnter={() => select(i, false)}
                />
              ))}
            </svg>

            <AnimatePresence>
              {active !== null && tip && (
                <motion.div
                  key="tip"
                  initial={fromKeyboard ? false : { opacity: 0, scale: 0.97 }}
                  animate={{ opacity: 1, scale: 1, transition: enter }}
                  exit={{ opacity: 0, transition: exit }}
                  className="pointer-events-none absolute z-10 rounded-xl bg-surface-raised px-3 py-2 text-xs"
                  style={{
                    width: Math.min(TIP, width),
                    left: Math.min(
                      Math.max(tip[0] - TIP / 2, 0),
                      Math.max(width - TIP, 0),
                    ),
                    // Below the vertex on the top half, above it on the bottom.
                    ...(tip[1] <= cy
                      ? { top: tip[1] + 12, transformOrigin: "top center" }
                      : {
                          bottom: height - tip[1] + 12,
                          transformOrigin: "bottom center",
                        }),
                  }}
                >
                  <p className="flex gap-3">
                    <span className="flex-1 font-medium">{axes[active]}</span>
                    <span className="font-mono tabular-nums">{values[active]}</span>
                  </p>
                  {people.length > 0 && (
                    <p className="mt-1 font-mono text-[0.8125rem] text-foreground tabular-nums">
                      {memberLine(active)}
                    </p>
                  )}
                  {baseline && (
                    <p className="mt-1 flex gap-3 text-muted-foreground">
                      <span className="flex-1">{baseline.label}</span>
                      <span className="font-mono tabular-nums">
                        {format(baseline.values[active] ?? 0)}
                      </span>
                    </p>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <div className={cn(legendRow, "justify-center")}>
            <span className="flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="size-2 rounded-full"
                style={{ background: brand }}
              />
              {series.label}
            </span>
            {baseline && (
              <span className="flex items-center gap-1.5">
                <svg
                  aria-hidden="true"
                  width={12}
                  height={2}
                  className="overflow-visible"
                >
                  <line
                    x1={0}
                    y1={1}
                    x2={12}
                    y2={1}
                    className="stroke-foreground/45"
                    strokeWidth={1.25}
                    strokeDasharray="3 2"
                  />
                </svg>
                {baseline.label}
              </span>
            )}
            {people.map((m) => (
              <span key={m.id} className="flex items-center gap-1.5" title={m.name}>
                <span
                  aria-hidden="true"
                  className="size-2 rounded-full"
                  style={{ background: m.color }}
                />
                {m.label}
              </span>
            ))}
          </div>

          <div className="pointer-events-none sr-only">
            <table>
              <caption className="sr-only">{title}</caption>
              <thead>
                <tr>
                  <th scope="col">{labels.axis}</th>
                  <th scope="col">{series.label}</th>
                  {baseline && <th scope="col">{baseline.label}</th>}
                  {people.map((m) => (
                    <th key={m.id} scope="col">
                      {m.name ?? m.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {axes.map((axis, i) => (
                  <tr key={axis}>
                    <th scope="row">{axis}</th>
                    <td>{values[i]}</td>
                    {baseline && <td>{format(baseline.values[i] ?? 0)}</td>}
                    {people.map((m) => (
                      <td key={m.id}>{format(m.values[i] ?? 0)}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p role="status" aria-live="polite" className="sr-only">
            {fromKeyboard && active !== null
              ? [
                  `${axes[active]}: ${series.label} ${values[active]}`,
                  baseline && `${baseline.label} ${format(baseline.values[active] ?? 0)}`,
                  ...people.map(
                    (m) => `${m.name ?? m.label} ${format(m.values[active] ?? 0)}`,
                  ),
                ]
                  .filter(Boolean)
                  .join(", ")
              : ""}
          </p>
        </Panel>
      </Shell>
    </MotionConfig>
  );
}

function RadarChartSkeleton({
  axes,
  max,
  baseline,
  members,
  title,
  subtitle,
  headline,
  skeleton,
  labels: labelOverrides,
  className,
}: Omit<RadarChartProps, "loading">) {
  const labels = useLabels("radar-chart", defaultLabels, labelOverrides);
  const n = Math.max(3, skeleton?.count ?? axes?.length ?? 6);
  const width = 560;
  const height = 320;
  const cx = width / 2;
  const cy = height / 2;
  const radius = 96;
  const at = (index: number, r: number) => {
    const angle = (index / n) * 2 * Math.PI;
    return [round(cx + r * Math.sin(angle)), round(cy - r * Math.cos(angle))] as const;
  };
  const polygon = (share: number) =>
    Array.from({ length: n }, (_, index) => {
      const [x, y] = at(index, radius * share);
      return `${index ? "L" : "M"}${x} ${y}`;
    }).join("") + "Z";
  const steps = Number.isInteger(max) && max <= 10 ? max : 4;
  const memberCount = members === undefined ? 0 : (members?.length ?? 4);
  const legendCount = 1 + (baseline !== undefined ? 1 : 0) + memberCount;

  return (
    <Shell className={cn("max-w-xl", className)}>
      <ShellHeader
        icon={Polygon}
        title={title}
        subtitle={subtitle}
        aside={
          headline !== undefined ? (
            <div className="flex items-baseline gap-1.5">
              <Skeleton className="h-6 w-12" />
              <Skeleton className="h-3 w-14" />
            </div>
          ) : undefined
        }
      />
      <SkeletonGroup label={labels.loading}>
        <Panel aria-hidden="true" className="p-4">
          <svg
            direction="ltr"
            viewBox={`0 0 ${width} ${height}`}
            className="block h-auto w-full animate-pulse overflow-visible motion-reduce:animate-none"
          >
            {Array.from({ length: steps }, (_, index) => (
              <path
                key={index}
                d={polygon((index + 1) / steps)}
                fill="none"
                className="stroke-foreground/10"
                strokeLinejoin="round"
              />
            ))}
            {Array.from({ length: n }, (_, index) => {
              const [x, y] = at(index, radius);
              return (
                <line
                  key={index}
                  x1={cx}
                  y1={cy}
                  x2={x}
                  y2={y}
                  className="stroke-foreground/10"
                />
              );
            })}

            {baseline !== undefined && (
              <path
                d={polygon(0.76)}
                fill="none"
                className="stroke-foreground/20"
                strokeWidth={1.25}
                strokeDasharray="4 4"
                strokeLinejoin="round"
              />
            )}
            <path
              d={polygon(0.58)}
              className="fill-foreground/[0.06] stroke-foreground/15"
              strokeWidth={1.75}
              strokeLinejoin="round"
            />
            {Array.from({ length: n }, (_, index) => {
              const [x, y] = at(index, radius * 0.58);
              return (
                <circle
                  key={index}
                  cx={x}
                  cy={y}
                  r={3.5}
                  className="fill-foreground/15"
                />
              );
            })}

            {Array.from({ length: n }, (_, index) => {
              const [x, y] = at(index, radius + 28);
              return (
                <rect
                  key={index}
                  x={x - 22}
                  y={y - 5}
                  width={44}
                  height={10}
                  rx={5}
                  className="fill-foreground/[0.08]"
                />
              );
            })}
          </svg>

          <div className={cn(legendRow, "justify-center gap-y-2")}>
            {Array.from({ length: legendCount }, (_, index) => (
              <Skeleton key={index} className="h-3 w-16 rounded-full" />
            ))}
          </div>
        </Panel>
      </SkeletonGroup>
    </Shell>
  );
}
