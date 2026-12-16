// uilab (https://uilab.tmih06.com) · MIT License
// Copyright (c) 2026 TUFFUI contributors
// Copyright (c) 2026 tmih06
"use client";

import { useLabels } from "@/components/ui/i18n";
import { Timer } from "@phosphor-icons/react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { useState } from "react";
import {
  Skeleton,
  SkeletonGroup,
  SkeletonScaffold,
} from "@/components/ui/loading-skeleton";
import { Panel, Shell, ShellHeader } from "@/components/ui/surface";
import { prefixSums, round, sum, useElementWidth } from "@/lib/component-utils";
import { enter } from "@/lib/motion-tokens";
import { cn } from "@/lib/utils";

export type LapSector = {
  id: string;
  /** Stage name, e.g. "retrieve". */
  label: string;
  /** Best split for this stage, in seconds. */
  best: number;
  /** Split in seconds once the stage is done. Leave out while it runs. */
  split?: number;
};

export type LapTimerSkeletonOptions = {
  /** Number of sector-row placeholders before the real cardinality is known. */
  count?: number;
};

export type LapTimerProps = {
  /** Stages in order. The first one without a `split` is the running one. Pass null while loading. */
  sectors: Array<LapSector> | null;
  /** Seconds since the lap started. Drives the hand and the clock. Pass null while loading. */
  elapsed: number | null;
  /** Force the skeleton while refetching, even when stale data is available. */
  loading?: boolean;
  /** Shape hints for the loading state. */
  skeleton?: LapTimerSkeletonOptions;
  /** Best full lap in seconds. Defaults to the sum of the sector bests. */
  best?: number;
  /** Whether the lap is still going. When false, the last split ends the lap. */
  running?: boolean;
  /** Seconds per turn of the dial. Picked from the best lap when left out. */
  dial?: number;
  title: string;
  subtitle?: string;
  /** Line above the sector table, e.g. "Lap 3". */
  lap?: string;
  /** Extra content at the end of the header, e.g. a status pill. */
  aside?: React.ReactNode;
  /** Formats split times. */
  format?: (seconds: number) => string;
  /** UI strings, for translating the timer. */
  labels?: Partial<LapTimerLabels>;
  className?: string;
};

export type LapTimerLabels = {
  /** Screen-reader announcement while the lap is loading. */
  loading: string;
  /** Accessible name of the big clock. */
  elapsed: (clock: string) => string;
  onPace: string;
  /** `delta` is signed, e.g. "−0.8". */
  vsBest: (delta: string) => string;
  sectors: (done: number, total: number) => string;
  best: (time: string) => string;
  /** Accessible summary of the dial. */
  dial: (title: string, clock: string, delta: string, best: string) => string;
  /** Short sector name in the table and sub-dial, e.g. "S1". */
  sector: (n: number) => string;
  /** Sub-dial text once the lap is done. */
  lap: string;
  /** Minute marks on long dials, e.g. "5m". */
  minutes: (m: number) => string;
  caption: string;
  sectorColumn: string;
  splitColumn: string;
  deltaColumn: string;
  /** Announced when a sector closes. */
  split: (label: string, time: string, delta: string) => string;
  /** Appended to the last announcement when the lap ends. */
  lapDone: (clock: string) => string;
};

const defaultLabels: LapTimerLabels = {
  loading: "Loading lap timer",
  elapsed: (clock) => `Elapsed ${clock}`,
  onPace: "on pace",
  vsBest: (delta) => `${delta} s vs best lap`,
  sectors: (done, total) => `${done} of ${total} sectors`,
  best: (time) => `best ${time}`,
  dial: (title, clock, delta, best) =>
    `${title}: ${clock} elapsed, ${delta} seconds against the best lap of ${best}.`,
  sector: (n) => `S${n}`,
  lap: "LAP",
  minutes: (m) => `${m}m`,
  caption: "Sector splits against best",
  sectorColumn: "Sector",
  splitColumn: "Split",
  deltaColumn: "Delta vs best",
  split: (label, time, delta) => `${label} split ${time}, ${delta} seconds against best.`,
  lapDone: (clock) => ` Lap ${clock}.`,
};

const MAX_DIAL = 288;
const DIALS = [10, 15, 20, 30, 60, 90, 120, 180, 300, 600, 900, 1800, 3600];
const TICKS = Array.from({ length: 60 }, (_, i) => i);

const polar = (angle: number, radius: number, ox: number, oy: number) => {
  const rad = ((angle - 90) * Math.PI) / 180;
  return [
    round(ox + radius * Math.cos(rad)),
    round(oy + radius * Math.sin(rad)),
  ] as const;
};

/** 41.8 → "00:41.8" */
function clock(seconds: number) {
  const t = Math.max(0, Math.floor(seconds * 10) / 10);
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return `${String(m).padStart(2, "0")}:${s.toFixed(1).padStart(4, "0")}`;
}

/** Signed delta with a real minus sign: "−0.8", "+0.4". */
function signed(delta: number) {
  const d = Math.round(delta * 10) / 10;
  if (d === 0) {
    return "±0.0";
  }
  return `${d < 0 ? "−" : "+"}${Math.abs(d).toFixed(1)}`;
}

/**
 * A run as a stopwatch. The hand sweeps the dial while each stage paints its
 * sector — green when it beat its best split, grey when it didn't — and the
 * clock carries the live delta against the best lap.
 */
export function LapTimer({
  sectors,
  elapsed,
  loading = false,
  skeleton,
  ...props
}: LapTimerProps) {
  const scaffoldLabels = useLabels("lap-timer", defaultLabels, props.labels);
  if (loading || sectors === null || elapsed === null) {
    if (sectors !== null && elapsed !== null) {
      return (
        <SkeletonScaffold label={scaffoldLabels.loading}>
          <LapTimerLoaded {...props} sectors={sectors} elapsed={elapsed} />
        </SkeletonScaffold>
      );
    }
    return <LapTimerSkeleton {...props} sectors={sectors} skeleton={skeleton} />;
  }
  return <LapTimerLoaded {...props} sectors={sectors} elapsed={elapsed} />;
}

function LapTimerLoaded({
  sectors,
  elapsed,
  best: bestLap,
  running = true,
  dial: dialProp,
  title,
  subtitle,
  lap,
  aside,
  format = (s) => `${s.toFixed(1)} s`,
  labels: labelOverrides,
  className,
}: Omit<LapTimerProps, "sectors" | "elapsed" | "loading" | "skeleton"> & {
  sectors: Array<LapSector>;
  elapsed: number;
}) {
  const labels = useLabels("lap-timer", defaultLabels, labelOverrides);
  const [ref, width, measured] = useElementWidth(MAX_DIAL);
  const [hover, setHover] = useState<string | null>(null);

  const best = bestLap ?? sum(sectors.map((s) => s.best));
  const done = sectors.filter((s) => s.split !== undefined).length;
  const currentIndex = running && done < sectors.length ? done : -1;
  const doneTime = sum(sectors.slice(0, done).map((s) => s.split ?? 0));
  const finished = !running && done === sectors.length && sectors.length > 0;
  const now = finished ? doneTime : Math.max(elapsed, doneTime);
  const inSector = now - doneTime;

  // Live delta: what's lost or gained in finished sectors, plus any overrun
  // in the running one. Ahead of pace never shows until a sector closes.
  const current = currentIndex >= 0 ? sectors[currentIndex] : undefined;
  const delta =
    sum(sectors.slice(0, done).map((s) => (s.split ?? 0) - s.best)) +
    (current ? Math.max(0, inSector - current.best) : 0);
  const started = now > 0;
  const ahead = delta < -0.05;

  const turn = dialProp ?? DIALS.find((d) => d >= Math.max(best, now) * 1.04) ?? 3600;
  // Numbers around the face: the most that land on whole values.
  const count = [12, 6, 5, 4, 3, 2].find((n) => Number.isInteger(turn / n)) ?? 4;
  const labelOf = (v: number) =>
    turn >= 300 && v % 60 === 0 ? labels.minutes(v / 60) : `${v}`;

  // Geometry
  const size = Math.max(160, Math.min(MAX_DIAL, Math.floor(width)));
  const c = size / 2;
  const R = c - 10;
  const ring = 5;
  const tickOut = R - ring - 5;
  const numR = tickOut - 20;
  const sub = { x: c, y: round(c - R * 0.36), r: round(R * 0.2) };

  const deg = (t: number) => (t / turn) * 360;
  const arc = (a0: number, a1: number, r: number, ox = c, oy = c) => {
    const end = Math.min(a1, a0 + 359.9);
    const [x0, y0] = polar(a0, r, ox, oy);
    const [x1, y1] = polar(end, r, ox, oy);
    return `M${x0} ${y0}A${r} ${r} 0 ${end - a0 > 180 ? 1 : 0} 1 ${x1} ${y1}`;
  };

  // One arc per started sector; a small gap keeps neighbours apart.
  const degAt = (time: number) => (time / turn) * 360;
  const arcAt = (a0: number, a1: number, r: number) => {
    const end = Math.min(a1, a0 + 359.9);
    const [x0, y0] = polar(a0, r, c, c);
    const [x1, y1] = polar(end, r, c, c);
    return `M${x0} ${y0}A${r} ${r} 0 ${end - a0 > 180 ? 1 : 0} 1 ${x1} ${y1}`;
  };
  const starts = prefixSums(sectors.map((s) => s.split ?? 0));
  const arcs = sectors.flatMap((s, i) => {
    const start = starts[i];
    const length = s.split ?? (i === currentIndex ? inSector : 0);
    if (length <= 0) {
      return [];
    }
    const a0 = degAt(start);
    const a1 = degAt(start + length);
    const gap = s.split !== undefined && a1 - a0 > 4 ? 1.2 : 0;
    const state = s.split === undefined ? "live" : s.split < s.best ? "faster" : "slower";
    return [{ id: s.id, d: arcAt(a0 + (i ? gap : 0), a1 - gap, R - ring / 2), state }];
  });

  const hand = deg(now);
  const ticks = TICKS;
  const subFrac = current
    ? inSector / Math.max(current.best, 0.001)
    : started
      ? now / Math.max(best, 0.001)
      : 0;
  const subLabel = current ? labels.sector(currentIndex + 1) : labels.lap;
  const last = done > 0 ? sectors[done - 1] : undefined;

  return (
    <MotionConfig reducedMotion="user">
      <Shell className={cn("max-w-md", className)}>
        <ShellHeader icon={Timer} title={title} subtitle={subtitle} aside={aside} />
        <Panel className="p-4 @sm:p-5">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <p
              dir="ltr"
              className="font-mono text-[2rem] leading-none font-medium tracking-tight tabular-nums"
              aria-label={labels.elapsed(clock(now))}
            >
              {clock(now)}
            </p>
            {started && (
              <p
                className={cn(
                  "font-mono text-[0.8125rem] tabular-nums transition-colors duration-200",
                  ahead ? "text-positive" : "text-muted-foreground",
                )}
              >
                {done === 0 && delta <= 0 ? labels.onPace : labels.vsBest(signed(delta))}
              </p>
            )}
          </div>
          <div className="mt-2 flex items-center justify-between gap-3 text-[0.8125rem] text-muted-foreground">
            <span className="truncate">
              {[lap, labels.sectors(done, sectors.length)].filter(Boolean).join(" · ")}
            </span>
            <span className="flex shrink-0 items-center gap-1.5 font-mono tabular-nums">
              <svg aria-hidden="true" width={8} height={6} className="fill-foreground">
                <path d="M4 6L0 0H8Z" />
              </svg>
              {labels.best(format(best))}
            </span>
          </div>

          {/* The dial is a clock face: it turns clockwise in every direction. */}
          <div ref={ref} dir="ltr" className="mt-4 flex justify-center">
            <svg
              key={measured ? "measured" : "guess"}
              visibility={measured ? undefined : "hidden"}
              role="img"
              aria-label={labels.dial(title, clock(now), signed(delta), format(best))}
              width={size}
              height={size}
              direction="ltr"
              className="block [&_text]:[unicode-bidi:plaintext]"
            >
              {/* Sector track */}
              <circle
                cx={c}
                cy={c}
                r={R - ring / 2}
                fill="none"
                strokeWidth={ring}
                className="stroke-foreground/[0.07]"
              />
              {arcs.map((a) => (
                <path
                  key={a.id}
                  d={a.d}
                  fill="none"
                  strokeWidth={ring}
                  strokeLinecap="round"
                  className={cn(
                    "transition-[stroke,opacity] duration-200 ease-ui-out",
                    a.state === "live"
                      ? "stroke-brand"
                      : a.state === "faster"
                        ? "stroke-positive"
                        : "stroke-foreground/35",
                    hover && hover !== a.id && "opacity-30",
                  )}
                />
              ))}

              {/* Best lap: a notch outside the track */}
              {best > 0 && best < turn && (
                <path
                  d={(() => {
                    const a = deg(best);
                    const w = (4 / (R + 8)) * (180 / Math.PI);
                    const [x0, y0] = polar(a, R + 1, c, c);
                    const [x1, y1] = polar(a - w, R + 8, c, c);
                    const [x2, y2] = polar(a + w, R + 8, c, c);
                    return `M${x0} ${y0}L${x1} ${y1}L${x2} ${y2}Z`;
                  })()}
                  strokeLinejoin="round"
                  strokeWidth={1}
                  className="fill-foreground stroke-foreground"
                />
              )}

              {/* Face: ticks light up as the hand passes */}
              {ticks.map((i) => {
                const major = i % (60 / count) === 0;
                const a = i * 6;
                const [x1, y1] = polar(a, tickOut, c, c);
                const [x2, y2] = polar(a, tickOut - (major ? 8 : 4), c, c);
                const lit = started && a <= hand;
                return (
                  <line
                    key={i}
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    strokeWidth={major ? 1.5 : 1}
                    strokeLinecap="round"
                    className={cn(
                      major
                        ? lit
                          ? "stroke-foreground/80"
                          : "stroke-foreground/35"
                        : lit
                          ? "stroke-foreground/45"
                          : "stroke-foreground/15",
                    )}
                  />
                );
              })}
              {Array.from({ length: count }, (_, k) => {
                const v = ((k + 1) * turn) / count;
                const [x, y] = polar((360 * (k + 1)) / count, numR, c, c);
                return (
                  <text
                    key={k}
                    x={x}
                    y={y}
                    dy="0.35em"
                    style={{ fontSize: size < 220 ? 10 : 11, textAnchor: "middle" }}

                    className="fill-muted-foreground font-mono tabular-nums"
                  >
                    {labelOf(v)}
                  </text>
                );
              })}

              {/* Sub-dial: the running sector against its best split */}
              <circle
                cx={sub.x}
                cy={sub.y}
                r={sub.r}
                className="fill-foreground/[0.05]"
              />
              <circle
                cx={sub.x}
                cy={sub.y}
                r={sub.r - 3}
                fill="none"
                strokeWidth={2}
                className="stroke-foreground/10"
              />
              {subFrac > 0 && (
                <path
                  d={arc(0, Math.min(subFrac, 1) * 360, sub.r - 3, sub.x, sub.y)}
                  fill="none"
                  strokeWidth={2}
                  strokeLinecap="round"
                  className={cn(
                    subFrac > 1
                      ? "stroke-foreground/40"
                      : current
                        ? "stroke-brand"
                        : "stroke-positive",
                  )}
                />
              )}
              <text
                x={sub.x}
                y={sub.y}
                dy="0.35em"
                style={{ fontSize: size < 220 ? 9 : 10, textAnchor: "middle" }}

                className="fill-foreground font-mono font-medium tracking-wide rtl:tracking-normal"
              >
                {subLabel}
              </text>

              {/* Hand */}
              <g transform={`rotate(${round(hand)} ${c} ${c})`}>
                <line
                  x1={c}
                  y1={round(c + 16)}
                  x2={c}
                  y2={round(c - (R - ring - 4))}
                  strokeWidth={1.75}
                  strokeLinecap="round"
                  className="stroke-foreground"
                />
                <circle cx={c} cy={round(c + 16)} r={3} className="fill-foreground" />
              </g>
              <circle cx={c} cy={c} r={6} className="fill-brand" />
              <circle cx={c} cy={c} r={2} className="fill-surface-inset" />
            </svg>
          </div>

          <table className="mt-5 w-full text-[0.8125rem]">
            <caption className="sr-only">{labels.caption}</caption>
            <thead className="sr-only">
              <tr>
                <th scope="col">{labels.sectorColumn}</th>
                <th scope="col">{labels.splitColumn}</th>
                <th scope="col">{labels.deltaColumn}</th>
              </tr>
            </thead>
            <tbody>
              {sectors.map((s, i) => {
                const isLive = i === currentIndex;
                const has = s.split !== undefined;
                const faster = has && (s.split ?? 0) < s.best;
                return (
                  <tr
                    key={s.id}
                    onPointerEnter={() => has && setHover(s.id)}
                    onPointerLeave={() => setHover(null)}
                    className={cn(
                      "h-10 transition-opacity duration-200 ease-ui-out",
                      hover && hover !== s.id && "opacity-50",
                    )}
                  >
                    <th scope="row" className="pe-3 text-start font-normal">
                      <span className="flex items-center gap-2.5">
                        <span
                          aria-hidden="true"
                          className={cn(
                            "h-1 w-3.5 shrink-0 rounded-full transition-colors duration-200",
                            isLive
                              ? "bg-brand"
                              : !has
                                ? "bg-tint-strong"
                                : faster
                                  ? "bg-positive"
                                  : "bg-foreground/35",
                          )}
                        />
                        <span className="font-mono text-muted-foreground tabular-nums">
                          {labels.sector(i + 1)}
                        </span>
                        <span
                          className={cn(
                            "truncate",
                            !has && !isLive && "text-muted-foreground",
                          )}
                        >
                          {s.label}
                        </span>
                      </span>
                    </th>
                    <td
                      className={cn(
                        "w-20 text-end font-mono tabular-nums",
                        !has && "text-muted-foreground",
                      )}
                    >
                      {has ? format(s.split ?? 0) : isLive ? format(inSector) : "—"}
                    </td>
                    <td className="w-16 text-end font-mono tabular-nums">
                      <AnimatePresence initial={false}>
                        {has && (
                          <motion.span
                            key="delta"
                            initial={{ opacity: 0, y: 4 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={enter}
                            // Signed numbers keep their sign on the left.
                            dir="ltr"
                            className={cn(
                              "inline-block",
                              faster ? "text-positive" : "text-muted-foreground",
                            )}
                          >
                            {signed((s.split ?? 0) - s.best)}
                          </motion.span>
                        )}
                      </AnimatePresence>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          <p role="status" aria-live="polite" className="sr-only">
            {last && last.split !== undefined
              ? `${labels.split(last.label, format(last.split), signed(last.split - last.best))}${finished ? labels.lapDone(clock(now)) : ""}`
              : ""}
          </p>
        </Panel>
      </Shell>
    </MotionConfig>
  );
}

function LapTimerSkeleton({
  sectors,
  skeleton,
  title,
  subtitle,
  aside,
  labels: labelOverrides,
  className,
}: Omit<LapTimerProps, "elapsed" | "loading">) {
  const labels = useLabels("lap-timer", defaultLabels, labelOverrides);
  const count = skeleton?.count ?? sectors?.length ?? 3;

  return (
    <Shell className={cn("max-w-md", className)}>
      <ShellHeader icon={Timer} title={title} subtitle={subtitle} aside={aside} />
      <SkeletonGroup label={labels.loading}>
        <Panel className="p-4 @sm:p-5">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <Skeleton className="h-8 w-32" />
            <Skeleton className="h-3.5 w-24" />
          </div>
          <div className="mt-2 flex items-center justify-between gap-3">
            <Skeleton className="h-3.5 w-32" />
            <Skeleton className="h-3.5 w-20" />
          </div>

          <div dir="ltr" className="mt-4 flex justify-center">
            <div className="relative aspect-square w-full max-w-72">
              <Skeleton className="absolute inset-0 rounded-full" />
              <div className="absolute inset-[3%] rounded-full bg-surface-inset" />
              <Skeleton className="absolute start-[38%] top-[18%] size-[24%] rounded-full" />
              <Skeleton className="absolute start-[47.5%] top-[47.5%] size-[5%] rounded-full" />
            </div>
          </div>

          <div className="mt-5 flex flex-col">
            {Array.from({ length: count }, (_, i) => (
              <div
                key={i}
                className="grid h-10 grid-cols-[minmax(0,1fr)_5rem_4rem] items-center gap-x-3"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <Skeleton className="h-1 w-3.5 shrink-0 rounded-full" />
                  <Skeleton className="h-3 w-7 shrink-0" />
                  <Skeleton className="h-3.5 w-24" />
                </div>
                <Skeleton className="h-3 w-12 justify-self-end" />
                <Skeleton className="h-3 w-8 justify-self-end" />
              </div>
            ))}
          </div>
        </Panel>
      </SkeletonGroup>
    </Shell>
  );
}
