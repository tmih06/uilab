// uilab (https://uilab.tmih06.com) · MIT License
// Copyright (c) 2026 TUFFUI contributors
// Copyright (c) 2026 tmih06
"use client";

import { useLabels, useLocale } from "@/components/ui/i18n";
import { ChartPolar } from "@phosphor-icons/react";
import { MotionConfig, motion, useReducedMotion } from "motion/react";
import { useMemo, useState } from "react";
import {
  Skeleton,
  SkeletonGroup,
  SkeletonScaffold,
} from "@/components/ui/loading-skeleton";
import { Panel, Shell, ShellHeader } from "@/components/ui/surface";
import { circlePath, isKeyOf, round } from "@/lib/component-utils";
import { EASE_OUT } from "@/lib/motion-tokens";
import { legendRow } from "@/lib/recipes";
import { cn } from "@/lib/utils";

export type RadialSeries = {
  id: string;
  label: string;
  /** One value per sector. Series stack outward in order. */
  values: Array<number>;
  /** Any CSS color. Defaults to blue, then foreground, then muted. */
  color?: string;
};

export type RadialDotsSkeletonOptions = {
  /** Number of sector placeholders before the sector cardinality is known. */
  count?: number;
};

export type RadialDotsProps = {
  /** One label per sector, clockwise from the top: hours, weekdays, months. Pass null while loading. */
  labels: Array<string> | null;
  /** Stacked series, one value per sector. Pass null while loading. */
  series: Array<RadialSeries> | null;
  /** Force the skeleton while refetching, even when stale data is available. */
  loading?: boolean;
  /** Shape hints for the loading state. */
  skeleton?: RadialDotsSkeletonOptions;
  title: string;
  subtitle?: string;
  /** Big number in the middle and the line under it. Pass null while loading. */
  center: { value: string; caption?: string } | null;
  /** Which sector labels to draw around the edge. Defaults to the four quarters. */
  axis?: Array<number>;
  format?: (value: number) => string;
  onSelect?: (index: number) => void;
  /** Your own UI strings, for translating. `labels` is taken by the sectors. */
  strings?: Partial<RadialDotsLabels>;
  /** BCP 47 locale for the default number format. */
  locale?: string;
  className?: string;
};

export type RadialDotsLabels = {
  /** Screen-reader announcement while the cycle is loading. */
  loading: string;
  /** Screen-reader hint on the chart. `hourly` is true for 24 sectors. */
  instructions: (title: string, hourly: boolean) => string;
  /** Screen-reader summary of the busiest sector. */
  summary: (title: string, label: string, value: string) => string;
};

const defaultLabels: RadialDotsLabels = {
  loading: "Loading activity cycle",
  instructions: (title, hourly) =>
    `${title}. Use arrow keys to read each ${hourly ? "hour" : "slot"}.`,
  summary: (title, label, value) => `${title}: busiest ${label} with ${value}`,
};

const SIZE = 300;
const C = SIZE / 2;
const INNER = 70;
const RINGS = 8;
const RING = 8;
const LANES = 3;
const palette = [
  "var(--brand)",
  "var(--foreground)",
  "color-mix(in oklab, var(--foreground) 45%, transparent)",
];
const polar = (turn: number, r: number) => {
  const a = turn * 2 * Math.PI - Math.PI / 2;
  // Rounded so server and client trig agree and hydration matches.
  return [round(C + r * Math.cos(a)), round(C + r * Math.sin(a))] as const;
};

/**
 * A cycle drawn as rings of dots: each sector is a slot in the cycle (an hour
 * of the day, a day of the week), and its dots stack outward, series by
 * series. Shows when things happen, not just how many.
 */
export function RadialDots({
  labels,
  series,
  center,
  loading = false,
  skeleton,
  ...props
}: RadialDotsProps) {
  const scaffoldLabels = useLabels("radial-dots", defaultLabels, props.strings);
  if (loading || labels === null || series === null || center === null) {
    if (labels !== null && series !== null && center !== null) {
      return (
        <SkeletonScaffold label={scaffoldLabels.loading}>
          <RadialDotsLoaded {...props} labels={labels} series={series} center={center} />
        </SkeletonScaffold>
      );
    }
    return (
      <RadialDotsSkeleton
        {...props}
        labels={labels}
        series={series}
        center={center}
        skeleton={skeleton}
      />
    );
  }
  return <RadialDotsLoaded {...props} labels={labels} series={series} center={center} />;
}

function RadialDotsLoaded({
  labels,
  series,
  title,
  subtitle,
  center,
  axis,
  locale: localeProp,
  format: formatProp,
  onSelect,
  strings,
  className,
}: Omit<RadialDotsProps, "labels" | "series" | "center" | "loading" | "skeleton"> & {
  labels: Array<string>;
  series: Array<RadialSeries>;
  center: { value: string; caption?: string };
}) {
  const locale = useLocale(localeProp);
  const format = formatProp ?? ((v: number) => v.toLocaleString(locale));
  const text = useLabels("radial-dots", defaultLabels, strings);
  const reduce = useReducedMotion();
  const [active, setActive] = useState<number | null>(null);
  const [fromKeyboard, setFromKeyboard] = useState(false);

  const n = labels.length;
  const { colored, totals, peak, per } = useMemo(() => {
    const colored = series.map((s, i) => ({
      ...s,
      color: s.color ?? palette[i % palette.length],
    }));
    const totals = labels.map((_, i) =>
      colored.reduce((sum, s) => sum + (s.values[i] ?? 0), 0),
    );
    const peak = Math.max(1, ...totals);
    // The busiest sector fills every ring.
    return { colored, totals, peak, per: peak / (RINGS * LANES) };
  }, [series, labels]);
  const quarters = useMemo(
    () => axis ?? [0, n / 4, n / 2, (3 * n) / 4].filter(Number.isInteger),
    [axis, n],
  );
  const geometry = useMemo(() => {
    const wedge = (i: number) => {
      const [x1, y1] = polar(i / n, INNER);
      const [x2, y2] = polar(i / n, C);
      const [x3, y3] = polar((i + 1) / n, C);
      const [x4, y4] = polar((i + 1) / n, INNER);
      return `M${x1} ${y1}L${x2} ${y2}A${C} ${C} 0 0 1 ${x3} ${y3}L${x4} ${y4}A${INNER} ${INNER} 0 0 0 ${x1} ${y1}Z`;
    };
    return {
      spokes: labels.map((_, i) => {
        const [x1, y1] = polar(i / n, C - 2);
        const [x2, y2] = polar(i / n, C + 4);
        const [tx, ty] = polar(i / n, C + 16);
        return { x1, y1, x2, y2, tx, ty, labeled: quarters.includes(i) };
      }),
      hitPaths: labels.map((_, i) => wedge(i)),
      sectors: labels.map((_, i) => {
        // Fill lanes ring by ring, inner series first.
        const slots: Array<string | null> = Array<string | null>(RINGS * LANES).fill(
          null,
        );
        let at = 0;
        for (const s of colored) {
          const dots = Math.round((s.values[i] ?? 0) / per);
          for (let k = 0; k < dots && at < slots.length; k++) {
            slots[at++] = s.color;
          }
        }
        const paths = new Map<string | null, Array<string>>();
        slots.forEach((color, k) => {
          const ring = Math.floor(k / LANES);
          const lane = k % LANES;
          const [x, y] = polar((i + (lane + 0.5) / LANES) / n, INNER + 6 + ring * RING);
          paths.set(color, [
            ...(paths.get(color) ?? []),
            circlePath(x, y, color ? 2.6 : 1.1),
          ]);
        });
        return Array.from(paths, ([color, d]) => ({ color, d: d.join(" ") }));
      }),
    };
  }, [labels, n, colored, per, quarters]);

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

  return (
    <MotionConfig reducedMotion="user">
      <Shell className={cn("max-w-sm", className)}>
        <ShellHeader icon={ChartPolar} title={title} subtitle={subtitle} />
        <Panel className="p-4">
          <div
            tabIndex={0}
            role="group"
            aria-label={text.instructions(title, n === 24)}
            onKeyDown={onKeyDown}
            onBlur={() => fromKeyboard && setActive(null)}
            className="relative mx-auto w-full max-w-72 rounded-full outline-offset-4"
          >
            {/* Clockwise like a clock face in every language; labels keep their own direction. */}
            <svg
              direction="ltr"
              viewBox={`-20 -20 ${SIZE + 40} ${SIZE + 40}`}
              role="img"
              aria-label={text.summary(title, labels[totals.indexOf(peak)], format(peak))}
              className="block w-full overflow-visible [&_text]:[unicode-bidi:plaintext]"
              onPointerLeave={() => select(null, false)}
            >
              {geometry.spokes.map(({ x1, y1, x2, y2, tx, ty, labeled }, i) => {
                return (
                  <g key={i} className="text-muted-foreground">
                    <line
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      stroke="currentColor"
                      strokeOpacity={labeled ? 0.7 : 0.3}
                      strokeWidth={1.25}
                    />
                    {labeled && (
                      <text
                        x={tx}
                        y={ty}
                        dy="0.32em"
                        style={{ fontSize: 13, textAnchor: "middle" }}

                        fill="currentColor"
                        className="font-mono"
                      >
                        {labels[i]}
                      </text>
                    )}
                  </g>
                );
              })}

              <circle
                cx={C}
                cy={C}
                r={INNER - 6}
                fill="none"
                className="stroke-foreground/10"
              />

              {geometry.sectors.map((dots, i) => {
                const dim = active !== null && active !== i;
                return (
                  <motion.g
                    key={i}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{
                      duration: 0.3,
                      ease: EASE_OUT,
                      delay: reduce ? 0 : i * 0.02,
                    }}
                  >
                    <g
                      className={cn(
                        "transition-opacity duration-150",
                        dim && "opacity-40",
                        fromKeyboard && "duration-0",
                      )}
                    >
                      {dots.map(({ color, d }) =>
                        color ? (
                          <path key={color} d={d} style={{ fill: color }} />
                        ) : (
                          <path key="empty" d={d} className="fill-foreground/15" />
                        ),
                      )}
                    </g>
                  </motion.g>
                );
              })}

              {geometry.hitPaths.map((d, i) => (
                <path
                  key={i}
                  d={d}
                  fill="transparent"
                  onPointerEnter={() => select(i, false)}
                />
              ))}
            </svg>

            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
              {active === null ? (
                <>
                  <p className="text-2xl font-medium tracking-tight rtl:tracking-normal">
                    {center.value}
                  </p>
                  {center.caption && (
                    <p className="text-xs text-muted-foreground">{center.caption}</p>
                  )}
                </>
              ) : (
                <>
                  <p className="font-mono text-xs text-muted-foreground">
                    {labels[active]}
                  </p>
                  <p className="text-xl font-medium tracking-tight tabular-nums">
                    {format(totals[active])}
                  </p>
                </>
              )}
            </div>
          </div>

          {colored.length > 1 && (
            <div className={cn(legendRow, "justify-center")}>
              {colored.map((s) => (
                <span key={s.id} className="flex items-center gap-1.5">
                  <span
                    aria-hidden="true"
                    className="size-2 rounded-full"
                    style={{ background: s.color }}
                  />
                  {s.label}
                  {/* The hovered sector's numbers live here, so the centre stays two lines. */}
                  {active !== null && (
                    <span className="font-mono text-foreground tabular-nums">
                      {format(s.values[active] ?? 0)}
                    </span>
                  )}
                </span>
              ))}
            </div>
          )}

          <p role="status" aria-live="polite" className="sr-only">
            {fromKeyboard && active !== null
              ? `${labels[active]}: ${colored.map((s) => `${s.label} ${format(s.values[active] ?? 0)}`).join(", ")}`
              : ""}
          </p>
        </Panel>
      </Shell>
    </MotionConfig>
  );
}

function RadialDotsSkeleton({
  labels,
  series,
  center,
  title,
  subtitle,
  axis,
  skeleton,
  strings,
  className,
}: Omit<RadialDotsProps, "loading">) {
  const text = useLabels("radial-dots", defaultLabels, strings);
  const sectorCount = Math.max(1, skeleton?.count ?? labels?.length ?? 24);
  const seriesCount = Math.max(0, series?.length ?? 3);
  const labeled = (
    axis ?? [0, sectorCount / 4, sectorCount / 2, (3 * sectorCount) / 4]
  ).filter((index) => Number.isInteger(index) && index >= 0 && index < sectorCount);

  return (
    <Shell className={cn("max-w-sm", className)}>
      <ShellHeader icon={ChartPolar} title={title} subtitle={subtitle} />
      <SkeletonGroup label={text.loading}>
        <Panel aria-hidden="true" className="p-4">
          <div className="relative mx-auto w-full max-w-72 rounded-full">
            <svg
              direction="ltr"
              viewBox={`-20 -20 ${SIZE + 40} ${SIZE + 40}`}
              className="block w-full animate-pulse overflow-visible motion-reduce:animate-none"
            >
              {Array.from({ length: sectorCount }, (_, i) => {
                const [x1, y1] = polar(i / sectorCount, C - 2);
                const [x2, y2] = polar(i / sectorCount, C + 4);
                return (
                  <line
                    key={i}
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    strokeWidth={1.25}
                    className="stroke-foreground/15"
                  />
                );
              })}

              <circle
                cx={C}
                cy={C}
                r={INNER - 6}
                fill="none"
                className="stroke-foreground/10"
              />
              {Array.from({ length: RINGS }, (_, ring) => (
                <circle
                  key={ring}
                  cx={C}
                  cy={C}
                  r={INNER + 6 + ring * RING}
                  fill="none"
                  strokeWidth={4}
                  strokeLinecap="round"
                  strokeDasharray="0.1 8"
                  className="stroke-foreground/[0.09]"
                />
              ))}

              {labeled.map((index) => {
                const [x, y] = polar(index / sectorCount, C + 16);
                return (
                  <rect
                    key={index}
                    x={x - 10}
                    y={y - 4}
                    width={20}
                    height={8}
                    rx={4}
                    className="fill-foreground/[0.08]"
                  />
                );
              })}
            </svg>

            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-1.5 text-center">
              <Skeleton className="h-7 w-16" />
              {(center === null || center.caption) && <Skeleton className="h-3 w-20" />}
            </div>
          </div>

          {seriesCount > 1 && (
            <div className={cn(legendRow, "justify-center")}>
              {Array.from({ length: seriesCount }, (_, i) => (
                <Skeleton key={i} className="h-3 w-16 rounded-full" />
              ))}
            </div>
          )}
        </Panel>
      </SkeletonGroup>
    </Shell>
  );
}
