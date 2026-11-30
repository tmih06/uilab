// uilab (https://uilab.tmih06.com) · MIT License
// Copyright (c) 2026 TUFFUI contributors
// Copyright (c) 2026 tmih06
"use client";

import { useLabels, useLocale } from "@/components/ui/i18n";
import { Rows } from "@phosphor-icons/react";
import { AnimatePresence, MotionConfig, motion, useReducedMotion } from "motion/react";
import { useLayoutEffect, useRef, useState } from "react";
import { Skeleton, SkeletonGroup } from "@/components/ui/loading-skeleton";
import { Panel, Shell, ShellHeader } from "@/components/ui/surface";
import { EASE_OUT, enter, exit } from "@/lib/motion-tokens";
import { cn } from "@/lib/utils";

export type MirrorRow = {
  id: string;
  label: string;
  sublabel?: string;
  /** One count per column, stacked above the line. */
  up: Array<number>;
  /** One count per column, stacked below the line. */
  down: Array<number>;
  /** Emphasize this row, e.g. the latest round. */
  current?: boolean;
};

export type MirrorMark = {
  column: number;
  label: string;
  /** Longer text for the tooltip. */
  note?: string;
};

export type MirrorStripsSkeletonOptions = {
  /** Number of row placeholders before the row cardinality is known. */
  count?: number;
  /** Number of column placeholders before the column cardinality is known. */
  columns?: number;
};

export type MirrorStripsProps = {
  /** One label per column; every few are drawn under the chart. Pass null while loading. */
  columns: Array<string> | null;
  /** Rows of mirrored counts. Pass null while loading. */
  rows: Array<MirrorRow> | null;
  /** Force the skeleton while refetching, even when stale data is available. */
  loading?: boolean;
  /** Shape hints for the loading state. */
  skeleton?: MirrorStripsSkeletonOptions;
  series: {
    up: { label: string; color?: string };
    down: { label: string; color?: string };
  };
  title: string;
  subtitle?: string;
  /** Columns pinned with a label above the chart. */
  marks?: Array<MirrorMark> | null;
  onSelect?: (column: number) => void;
  /** Your own UI strings, for translating. */
  labels?: Partial<MirrorStripsLabels>;
  /** BCP 47 locale for row totals. */
  locale?: string;
  className?: string;
};

export type MirrorStripsLabels = {
  /** Screen-reader announcement while the strips are loading. */
  loading: string;
  /** Note under the chart when dots stand for groups. */
  perDot: (count: number) => string;
  /** Screen-reader hint on the chart. */
  instructions: (title: string) => string;
};

const defaultLabels: MirrorStripsLabels = {
  loading: "Loading comparison",
  perDot: (count) => `1 dot = ${count}`,
  instructions: (title) => `${title}. Use arrow keys to read columns.`,
};

/** Narrow an arbitrary string to a key the dictionary actually has. */
function isKeyOf<T extends object>(
  key: string,
  dict: T,
): key is Extract<keyof T, string> {
  return Object.hasOwn(dict, key);
}

const LEFT = 64;
const RIGHT = 44;
const STACK = 5;
const ROW_GAP = 14;
const AXIS = 22;
const TOP = 22;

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

/**
 * Rows of dot strips with two series mirrored around a line, one above and
 * one below. Good for comparing rounds, weeks or releases on the same axis —
 * where activity clusters and how it shrinks over time.
 */
export function MirrorStrips({
  columns,
  rows,
  loading = false,
  skeleton,
  ...props
}: MirrorStripsProps) {
  if (loading || columns === null || rows === null) {
    return (
      <MirrorStripsSkeleton
        {...props}
        columns={columns}
        rows={rows}
        skeleton={skeleton}
      />
    );
  }
  return <MirrorStripsLoaded {...props} columns={columns} rows={rows} />;
}

function total(row: MirrorRow) {
  return row.up.reduce((a, b) => a + b, 0) + row.down.reduce((a, b) => a + b, 0);
}

function MirrorStripsLoaded({
  columns,
  rows,
  series,
  title,
  subtitle,
  marks: inputMarks = [],
  onSelect,
  labels: labelOverrides,
  locale: localeProp,
  className,
}: Omit<MirrorStripsProps, "columns" | "rows" | "loading" | "skeleton"> & {
  columns: Array<string>;
  rows: Array<MirrorRow>;
}) {
  const locale = useLocale(localeProp);
  const marks = inputMarks ?? [];
  const labels = useLabels("mirror-strips", defaultLabels, labelOverrides);
  const reduce = useReducedMotion();
  const [ref, width, measured] = useWidth();
  const [active, setActive] = useState<number | null>(null);
  const [fromKeyboard, setFromKeyboard] = useState(false);

  const upColor = series.up.color ?? "var(--foreground)";
  const downColor = series.down.color ?? "var(--brand)";
  const n = columns.length;
  const plotW = Math.max(width - LEFT - RIGHT, 60);
  const colW = plotW / Math.max(n, 1);
  const step = Math.min(colW, 6);
  const r = step * 0.36;
  const peak = Math.max(1, ...rows.flatMap((row) => [...row.up, ...row.down]));
  // One dot per sample until a stack would pass STACK dots, then one per group.
  const per = Math.max(1, Math.ceil(peak / STACK));
  const rowH = STACK * step * 2 + step;
  const height = TOP + rows.length * (rowH + ROW_GAP) - ROW_GAP + AXIS;
  const cx = (i: number) => LEFT + (i + 0.5) * colW;
  const rowY = (i: number) => TOP + i * (rowH + ROW_GAP) + rowH / 2;
  const labelEvery = Math.max(1, Math.ceil(n / Math.max(Math.floor(plotW / 48), 1)));
  const mark = active === null ? undefined : marks.find((m) => m.column === active);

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
      ArrowLeft: (active ?? n) - 1,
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
      <Shell className={cn("max-w-3xl", className)}>
        <ShellHeader
          icon={Rows}
          title={title}
          subtitle={subtitle}
          aside={
            <div className="hidden items-center gap-3 text-xs text-muted-foreground @md:flex">
              <span className="flex items-center gap-1.5">
                <span
                  aria-hidden="true"
                  className="size-2 rounded-full"
                  style={{ background: upColor }}
                />
                ↑ {series.up.label}
              </span>
              <span className="flex items-center gap-1.5">
                <span
                  aria-hidden="true"
                  className="size-2 rounded-full"
                  style={{ background: downColor }}
                />
                ↓ {series.down.label}
              </span>
            </div>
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
            {/* Columns run left to right in every language; labels keep their own direction. */}
            <svg
              direction="ltr"
              key={measured ? "measured" : "guess"}
              visibility={measured ? undefined : "hidden"}
              role="img"
              aria-label={`${title}: ${rows.map((row) => `${row.label} ${total(row)}`).join(", ")}`}
              width={width}
              height={height}
              className="block overflow-visible [&_text]:[unicode-bidi:plaintext]"
              onPointerLeave={() => select(null, false)}
            >
              {[
                ...new Set([
                  ...marks.map((m) => m.column),
                  ...(active === null ? [] : [active]),
                ]),
              ].map((column) => {
                const pinned = marks.find((m) => m.column === column);
                return (
                  <g key={column}>
                    <rect
                      x={LEFT + column * colW - 1}
                      y={TOP - 4}
                      width={colW + 2}
                      height={height - TOP - AXIS + 8}
                      rx={Math.min(colW / 2 + 1, 6)}
                      className={
                        column === active
                          ? "fill-foreground/[0.08]"
                          : "fill-foreground/[0.04]"
                      }
                    />
                    {pinned && (
                      <text
                        x={cx(column)}
                        y={TOP - 10}
                        textAnchor="middle"
                        fontSize="11"
                        className="fill-muted-foreground font-mono"
                      >
                        {pinned.label}
                      </text>
                    )}
                  </g>
                );
              })}

              {rows.map((row, ri) => {
                const y = rowY(ri);
                return (
                  <motion.g
                    key={row.id}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{
                      duration: 0.3,
                      ease: EASE_OUT,
                      delay: reduce ? 0 : ri * 0.06,
                    }}
                  >
                    <text
                      x={0}
                      y={y - 3}
                      fontSize="12"
                      className={cn(
                        "font-mono",
                        row.current ? "fill-foreground" : "fill-muted-foreground",
                      )}
                    >
                      {row.label}
                    </text>
                    {row.sublabel && (
                      <text
                        x={0}
                        y={y + 12}
                        fontSize="11"
                        className={row.current ? "fill-brand" : "fill-muted-foreground"}
                      >
                        {row.sublabel}
                      </text>
                    )}
                    <text
                      x={width}
                      y={y}
                      dy="0.32em"
                      textAnchor="end"
                      fontSize="12"
                      className={cn(
                        "font-mono tabular-nums",
                        row.current ? "fill-foreground" : "fill-muted-foreground",
                      )}
                    >
                      {total(row).toLocaleString(locale)}
                    </text>

                    {/* Empty slots, so the scale of each stack stays readable. */}
                    {columns.map((_, ci) =>
                      Array.from({ length: STACK * 2 }, (_, k) => {
                        const ring = (k % STACK) + 1;
                        const side = k < STACK ? -1 : 1;
                        return (
                          <circle
                            key={`${ci}-${k}`}
                            cx={cx(ci)}
                            cy={y + side * (ring - 0.5) * step}
                            r={r * 0.5}
                            className="fill-foreground/[0.07]"
                          />
                        );
                      }),
                    )}

                    {columns.map((_, ci) => {
                      const ups = Math.ceil((row.up[ci] ?? 0) / per);
                      const downs = Math.ceil((row.down[ci] ?? 0) / per);
                      const dim =
                        active !== null &&
                        active !== ci &&
                        !marks.some((m) => m.column === ci);
                      return (
                        <g
                          key={ci}
                          className={cn(
                            "transition-opacity duration-150",
                            dim && "opacity-50",
                            fromKeyboard && "duration-0",
                          )}
                        >
                          {Array.from({ length: ups }, (_, k) => (
                            <circle
                              key={`u${k}`}
                              cx={cx(ci)}
                              cy={y - (k + 0.5) * step}
                              r={r}
                              style={{ fill: upColor }}
                            />
                          ))}
                          {Array.from({ length: downs }, (_, k) => (
                            <circle
                              key={`d${k}`}
                              cx={cx(ci)}
                              cy={y + (k + 0.5) * step}
                              r={r}
                              style={{ fill: downColor }}
                            />
                          ))}
                        </g>
                      );
                    })}
                  </motion.g>
                );
              })}

              {columns.map((label, i) =>
                i % labelEvery === 0 ||
                (i === n - 1 && i % labelEvery >= labelEvery / 2) ? (
                  <text
                    key={i}
                    x={cx(i)}
                    y={height - 6}
                    textAnchor="middle"
                    fontSize="10"
                    className="fill-muted-foreground font-mono"
                  >
                    {label}
                  </text>
                ) : null,
              )}

              {columns.map((_, i) => (
                <rect
                  key={i}
                  x={LEFT + i * colW}
                  y={TOP}
                  width={colW}
                  height={height - TOP - AXIS}
                  fill="transparent"
                  onPointerEnter={() => select(i, false)}
                />
              ))}
            </svg>

            <AnimatePresence>
              {active !== null && (
                <motion.div
                  key="tip"
                  initial={fromKeyboard ? false : { opacity: 0, scale: 0.97 }}
                  animate={{ opacity: 1, scale: 1, transition: enter }}
                  exit={{ opacity: 0, transition: exit }}
                  className="pointer-events-none absolute z-10 min-w-40 rounded-xl bg-surface-raised px-3 py-2 text-xs"
                  style={{
                    top: TOP,
                    left:
                      cx(active) + colW + 168 > width
                        ? cx(active) - colW - 168
                        : cx(active) + colW + 4,
                    transformOrigin: "top left",
                  }}
                >
                  <p className="mb-1 font-medium">
                    {mark ? (mark.note ?? mark.label) : columns[active]}
                  </p>
                  {rows.map((row) => (
                    <p key={row.id} className="flex gap-3 text-muted-foreground">
                      <span className="flex-1 font-mono">{row.label}</span>
                      <span dir="ltr" className="font-mono text-foreground tabular-nums">
                        ↑{row.up[active] ?? 0} ↓{row.down[active] ?? 0}
                      </span>
                    </p>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {per > 1 && (
            <p className="mt-2 text-end text-xs text-muted-foreground">
              {labels.perDot(per)}
            </p>
          )}
          <p role="status" aria-live="polite" className="sr-only">
            {fromKeyboard && active !== null
              ? `${columns[active]}: ${rows.map((row) => `${row.label} ${series.up.label} ${row.up[active] ?? 0}, ${series.down.label} ${row.down[active] ?? 0}`).join("; ")}`
              : ""}
          </p>
        </Panel>
      </Shell>
    </MotionConfig>
  );
}

const SKELETON_STEP = 6;
const SKELETON_ROW_H = STACK * SKELETON_STEP * 2 + SKELETON_STEP;
const mirrorDotTexture =
  "radial-gradient(circle, color-mix(in oklab, var(--foreground) 10%, transparent) 1.3px, transparent 1.8px)";

function MirrorStripsSkeleton({
  columns,
  rows,
  series,
  title,
  subtitle,
  marks,
  skeleton,
  labels: labelOverrides,
  className,
}: Omit<MirrorStripsProps, "loading">) {
  const labels = useLabels("mirror-strips", defaultLabels, labelOverrides);
  const upColor = series.up.color ?? "var(--foreground)";
  const downColor = series.down.color ?? "var(--brand)";
  const rowCount = Math.max(0, skeleton?.count ?? rows?.length ?? 4);
  const inferredColumns = Math.max(12, ...(marks ?? []).map((mark) => mark.column + 1));
  const columnCount = Math.max(
    1,
    skeleton?.columns ?? columns?.length ?? inferredColumns,
  );
  const height = TOP + rowCount * (SKELETON_ROW_H + ROW_GAP) - ROW_GAP + AXIS;
  const pinned = new Set(
    (marks === null
      ? [Math.floor(columnCount / 2)]
      : (marks ?? []).map((mark) => mark.column)
    ).filter((column) => column < columnCount),
  );
  const labelEvery = Math.max(1, Math.ceil(columnCount / 8));
  const gridColumns = `repeat(${columnCount}, minmax(0, 1fr))`;
  // Grouping is a shape hint, not a value: stale data only decides whether the
  // scale-note line exists, never what it says.
  let peak = 1;
  if (rows) {
    for (const row of rows) {
      for (const value of [...row.up, ...row.down]) {
        peak = Math.max(peak, value);
      }
    }
  }
  const showScaleNote = rows === null || peak > STACK;

  return (
    <Shell className={cn("max-w-3xl", className)}>
      <ShellHeader
        icon={Rows}
        title={title}
        subtitle={subtitle}
        aside={
          <div className="hidden items-center gap-3 text-xs text-muted-foreground @md:flex">
            <span className="flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="size-2 rounded-full"
                style={{ background: upColor }}
              />
              ↑ {series.up.label}
            </span>
            <span className="flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="size-2 rounded-full"
                style={{ background: downColor }}
              />
              ↓ {series.down.label}
            </span>
          </div>
        }
      />
      <SkeletonGroup label={labels.loading}>
        <Panel aria-hidden="true" className="p-4">
          <div
            dir="ltr"
            className="relative animate-pulse overflow-hidden rounded-md motion-reduce:animate-none"
            style={{ height }}
          >
            {/* Pinned-column footprints span every row, as in the loaded chart. */}
            <div
              className="absolute grid"
              style={{
                left: LEFT,
                right: RIGHT,
                top: TOP - 4,
                height: Math.max(height - TOP - AXIS + 8, 0),
                gridTemplateColumns: gridColumns,
              }}
            >
              {Array.from({ length: columnCount }, (_, column) => (
                <div key={column} className="relative">
                  {pinned.has(column) && (
                    <>
                      <div className="absolute inset-0 rounded-md bg-foreground/[0.05]" />
                      <div className="absolute -top-4 left-1/2 h-2.5 w-8 -translate-x-1/2 rounded-full bg-foreground/10" />
                    </>
                  )}
                </div>
              ))}
            </div>

            {Array.from({ length: rowCount }, (_, row) => {
              const rowTop = TOP + row * (SKELETON_ROW_H + ROW_GAP);
              return (
                <div key={row}>
                  <div
                    className="absolute flex w-11 flex-col gap-1.5"
                    style={{ left: 0, top: rowTop + SKELETON_ROW_H / 2 - 10 }}
                  >
                    <div className="h-2.5 w-8 rounded-full bg-foreground/12" />
                    <div className="h-2 w-10 rounded-full bg-foreground/[0.07]" />
                  </div>
                  <div
                    className="absolute grid"
                    style={{
                      left: LEFT,
                      right: RIGHT,
                      top: rowTop,
                      height: SKELETON_ROW_H,
                      gridTemplateColumns: gridColumns,
                    }}
                  >
                    {Array.from({ length: columnCount }, (_, column) => (
                      <div key={column} className="relative">
                        <div
                          className="absolute inset-0"
                          style={{
                            backgroundImage: mirrorDotTexture,
                            backgroundPosition: "center",
                            backgroundSize: `${SKELETON_STEP * 2}px ${SKELETON_STEP}px`,
                          }}
                        />
                      </div>
                    ))}
                  </div>
                  <div
                    className="absolute h-2.5 w-8 rounded-full bg-foreground/12"
                    style={{ right: 0, top: rowTop + SKELETON_ROW_H / 2 - 5 }}
                  />
                </div>
              );
            })}

            <div
              className="absolute bottom-1 grid"
              style={{ left: LEFT, right: RIGHT, gridTemplateColumns: gridColumns }}
            >
              {Array.from({ length: columnCount }, (_, column) => (
                <div key={column} className="flex justify-center">
                  {column % labelEvery === 0 && (
                    <div className="h-2 w-5 rounded-full bg-foreground/[0.08]" />
                  )}
                </div>
              ))}
            </div>
          </div>

          {showScaleNote && (
            <div className="mt-2 flex justify-end">
              <Skeleton className="h-3 w-16" />
            </div>
          )}
        </Panel>
      </SkeletonGroup>
    </Shell>
  );
}
