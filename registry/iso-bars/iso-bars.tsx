// uilab (https://uilab.tmih06.com) · MIT License
// Copyright (c) 2026 TUFFUI contributors
// Copyright (c) 2026 tmih06
"use client";

import { useLabels } from "@/components/ui/i18n";
import { Cube } from "@phosphor-icons/react";
import { AnimatePresence, MotionConfig, motion, useReducedMotion } from "motion/react";
import { useId, useMemo, useState } from "react";
import {
  Skeleton,
  SkeletonGroup,
  SkeletonScaffold,
} from "@/components/ui/loading-skeleton";
import { Panel, Shell, ShellHeader } from "@/components/ui/surface";
import { isKeyOf, round, useElementWidth } from "@/lib/component-utils";
import { EASE_OUT, enter, exit, instant } from "@/lib/motion-tokens";
import { legendRow } from "@/lib/recipes";
import { cn } from "@/lib/utils";

export type IsoSeries = {
  id: string;
  label: string;
  /** One value per period. Series stack upward in order. */
  values: Array<number>;
  /** Any CSS color. Faces are shaded from it, so it works in both themes. */
  color?: string;
};

export type IsoRow = "back" | "front";

export type IsoBarsSkeletonOptions = {
  /** Number of period placeholders before the period cardinality is known. */
  count?: number;
};

export type IsoBarsProps = {
  /** One label per period, drawn along the front edge of the floor. Pass null while loading. */
  labels: Array<string> | null;
  /** The main stack, drawn in the back row. Pass null while loading. */
  back: Array<IsoSeries> | null;
  /** Force the skeleton while refetching, even when stale data is available. */
  loading?: boolean;
  /** Shape hints for the loading state. */
  skeleton?: IsoBarsSkeletonOptions;
  /** A smaller stack in front of it, e.g. rework or failures. Pass null while it loads. */
  front?: Array<IsoSeries> | null;
  title: string;
  subtitle?: string;
  /** Headline in the header, with an optional flag in warning or negative color. */
  aside?: {
    value: string;
    caption?: string;
    flag?: string;
    tone?: "warning" | "negative";
  } | null;
  /** Formats values in the tooltip and the table. */
  format?: (value: number) => string;
  onSelect?: (point: { row: IsoRow; index: number }) => void;
  /** Your own UI strings, for translating. `labels` is taken by the periods. */
  strings?: Partial<IsoBarsLabels>;
  className?: string;
};

export type IsoBarsLabels = {
  /** Screen-reader announcement while the chart is loading. */
  loading: string;
  /** Tooltip total row. */
  total: string;
  /** First column of the screen-reader table. */
  period: string;
  /** Screen-reader hint on the chart. */
  instructions: (title: string) => string;
  /** Screen-reader summary. `highest` is the period with the tallest main stack. */
  summary: (
    title: string,
    series: Array<string>,
    from: string,
    to: string,
    highest?: string,
  ) => string;
  /** Screen-reader reading of one prism. `values` is "label value" pairs, joined. */
  reading: (period: string, row: IsoRow, values: string) => string;
};

const defaultLabels: IsoBarsLabels = {
  loading: "Loading isometric chart",
  total: "Total",
  period: "Period",
  instructions: (title) =>
    `${title}. Use left and right arrows to read periods, up and down to switch rows.`,
  summary: (title, series, from, to, highest) =>
    `${title}: ${series.join(", ")} from ${from} to ${to}${highest ? `, highest ${highest}` : ""}`,
  reading: (period, row, values) => `${period}, ${row} row: ${values}`,
};

// Validated for both themes. The front row defaults to the alert colors.
const backPalette = [
  "var(--brand)",
  "#1a9e8c",
  "#bf5af2",
  "#b8862b",
  "#5e5ce6",
  "#30b0c7",
];
const frontPalette = ["var(--warning)", "var(--negative)", "#b8862b", "#5e5ce6"];
const EMPTY_SERIES: Array<IsoSeries> = [];
/** Screen units per floor cell. The svg scales to its container. */
const K = 40;
/** Gap around a prism inside its cell, as a share of the cell. */
const INSET = 0.18;
/** Where each row starts in depth, in cells. */
const ROW_V = { back: 0, front: 1.05 };
const PLATE = 0.35;
const THICK = 5;

/** Isometric projection: u runs along periods, v toward the viewer, h up. */
const iso = (u: number, v: number, h: number) =>
  [round((u - v) * K), round(((u + v) * K) / 2 - h)] as const;

const path = (points: Array<readonly [number, number]>) =>
  `M${points.map(([x, y]) => `${x} ${y}`).join("L")}Z`;

const compact = (n: number) =>
  Math.abs(n) >= 1_000_000
    ? `${+(n / 1_000_000).toFixed(1)}M`
    : Math.abs(n) >= 1000
      ? `${+(n / 1000).toFixed(1)}k`
      : `${+n.toFixed(1)}`;

type Colored = IsoSeries & { color: string };

type Prism = {
  row: IsoRow;
  index: number;
  u0: number;
  u1: number;
  v0: number;
  v1: number;
  segments: Array<{ series: Colored; h0: number; h1: number }>;
  total: number;
  height: number;
};

/** The three visible faces of one segment, at a share of its full height. */
function faces(p: Prism, h0: number, h1: number, top: boolean, grow: number) {
  const a = h0 * grow;
  const b = h1 * grow;
  return {
    left: path([
      iso(p.u0, p.v1, a),
      iso(p.u1, p.v1, a),
      iso(p.u1, p.v1, b),
      iso(p.u0, p.v1, b),
    ]),
    right: path([
      iso(p.u1, p.v1, a),
      iso(p.u1, p.v0, a),
      iso(p.u1, p.v0, b),
      iso(p.u1, p.v1, b),
    ]),
    top: top
      ? path([
          iso(p.u0, p.v0, b),
          iso(p.u1, p.v0, b),
          iso(p.u1, p.v1, b),
          iso(p.u0, p.v1, b),
        ])
      : null,
  };
}

/**
 * Stacked bars as isometric prisms on a floor plate. The back row holds the
 * main stack per period, the front row a smaller one, like rework or scrap, so
 * the cost of a period sits right next to its output.
 */
export function IsoBars({
  labels,
  back,
  loading = false,
  skeleton,
  ...props
}: IsoBarsProps) {
  const scaffoldLabels = useLabels("iso-bars", defaultLabels, props.strings);
  if (loading || labels === null || back === null) {
    if (labels !== null && back !== null) {
      return (
        <SkeletonScaffold label={scaffoldLabels.loading}>
          <IsoBarsLoaded {...props} labels={labels} back={back} />
        </SkeletonScaffold>
      );
    }
    return <IsoBarsSkeleton {...props} labels={labels} back={back} skeleton={skeleton} />;
  }
  return <IsoBarsLoaded {...props} labels={labels} back={back} />;
}

function totalOf(series: Array<Colored>, i: number) {
  return series.reduce((sum, s) => sum + Math.max(0, s.values[i] ?? 0), 0);
}

function IsoBarsLoaded({
  labels,
  back,
  front: inputFront = EMPTY_SERIES,
  title,
  subtitle,
  aside,
  format = compact,
  onSelect,
  strings,
  className,
}: Omit<IsoBarsProps, "labels" | "back" | "loading" | "skeleton"> & {
  labels: Array<string>;
  back: Array<IsoSeries>;
}) {
  const front = inputFront ?? EMPTY_SERIES;
  const text = useLabels("iso-bars", defaultLabels, strings);
  const uid = useId().replaceAll(":", "");
  const reduce = useReducedMotion();
  const [ref, width, measured] = useElementWidth(560);
  const [active, setActive] = useState<{ row: IsoRow; index: number } | null>(null);
  const [fromKeyboard, setFromKeyboard] = useState(false);

  const n = labels.length;
  const rows = useMemo<Array<{ row: IsoRow; series: Array<Colored> }>>(
    () =>
      [
        {
          row: "back" as const,
          series: back.map((s, i) => ({
            ...s,
            color: s.color ?? backPalette[i % backPalette.length],
          })),
        },
        {
          row: "front" as const,
          series: front.map((s, i) => ({
            ...s,
            color: s.color ?? frontPalette[i % frontPalette.length],
          })),
        },
      ].filter((r) => r.series.length),
    [back, front],
  );
  const rowNames = useMemo(() => rows.map((r) => r.row), [rows]);
  const {
    prismByKey,
    drawOrder,
    plate,
    depth,
    minX,
    minY,
    vbW,
    vbH,
    fontSize,
    labelEvery,
  } = useMemo(() => {
    const depth = (rowNames.includes("front") ? ROW_V.front : 0) + 1;
    const peak = Math.max(
      1,
      ...rows.flatMap((r) => labels.map((_, i) => totalOf(r.series, i))),
    );
    // Taller plots for longer floors, so prisms keep their proportions.
    const maxH = Math.min(Math.max((n + depth) * K * 0.4, 140), 280);

    const prisms: Array<Prism> = rows.flatMap(({ row, series }) =>
      labels.map((_, index) => {
        let h = 0;
        const segments = series.map((s) => {
          const h0 = h;
          h += (Math.max(0, s.values[index] ?? 0) / peak) * maxH;
          return { series: s, h0, h1: h };
        });
        return {
          row,
          index,
          u0: index + INSET,
          u1: index + 1 - INSET,
          v0: ROW_V[row] + INSET,
          v1: ROW_V[row] + 1 - INSET,
          segments,
          total: totalOf(series, index),
          height: h,
        };
      }),
    );
    // Painter's order: farther from the viewer first.
    const drawOrder = [...prisms].sort((a, b) => a.u0 + a.v0 - (b.u0 + b.v0));

    // Fit the viewBox around the plate, the tallest prism tops and the labels.
    const plate = [
      iso(-PLATE, -PLATE, 0),
      iso(n + PLATE, -PLATE, 0),
      iso(n + PLATE, depth + PLATE, 0),
      iso(-PLATE, depth + PLATE, 0),
    ] as const;
    const tops = prisms.map((p) => iso(p.u0, p.v0, p.height)[1]);
    const minY = Math.min(plate[0][1], ...tops) - 8;
    const maxX = plate[1][0] + 4;
    // Labels keep their screen size, so the room they need left of the first
    // one depends on the scale, which depends on that room. Solve for it.
    const labelX = iso(0.5, depth + PLATE + 0.2, 0)[0];
    const labelPx = Math.max(0, ...labels.map((l) => l.length)) * 6.2 + 4;
    const fitW = Math.max(width, labelPx + 120);
    const minX = Math.min(
      plate[3][0] - 4,
      (labelX * fitW - labelPx * maxX) / (fitW - labelPx),
    );
    const vbW = round(maxX - minX);
    const scale = fitW / vbW;
    // Keep text at 10px on screen and thin labels out when periods get close.
    const fontSize = round(10 / scale);
    const maxY = plate[2][1] + THICK + fontSize * 1.6;
    return {
      prismByKey: new Map(prisms.map((p) => [`${p.row}:${p.index}`, p])),
      drawOrder,
      plate,
      depth,
      minX,
      minY,
      vbW,
      vbH: round(maxY - minY),
      fontSize,
      labelEvery: Math.max(1, Math.ceil(24 / (K * scale))),
    };
  }, [rows, rowNames, labels, n, width]);

  const current = active ? prismByKey.get(`${active.row}:${active.index}`) : undefined;

  const select = (next: { row: IsoRow; index: number } | null, keyboard: boolean) => {
    setFromKeyboard(keyboard);
    setActive(next);
    if (next) {
      onSelect?.(next);
    }
  };

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (!n || !rowNames.length) {
      return;
    }
    if (event.key === "Escape") {
      return select(null, true);
    }
    const row = active?.row ?? rowNames[0];
    const index = active?.index;
    const at = rowNames.indexOf(row);
    const moves = {
      ArrowRight: { row, index: index === undefined ? 0 : (index + 1) % n },
      ArrowLeft: { row, index: index === undefined ? n - 1 : (index - 1 + n) % n },
      ArrowUp: { row: rowNames[Math.max(at - 1, 0)], index: index ?? 0 },
      ArrowDown: {
        row: rowNames[Math.min(at + 1, rowNames.length - 1)],
        index: index ?? 0,
      },
      Home: { row, index: 0 },
      End: { row, index: n - 1 },
    } satisfies Record<string, { row: IsoRow; index: number }>;
    if (!isKeyOf(event.key, moves)) {
      return;
    }
    event.preventDefault();
    select(moves[event.key], true);
  };

  const mainTotals = labels.map((_, i) => totalOf(rows[0]?.series ?? [], i));
  const peakIndex = mainTotals.indexOf(Math.max(...mainTotals));
  const summary = text.summary(
    title,
    rows.flatMap((r) => r.series.map((s) => s.label)),
    labels[0],
    labels.at(-1) ?? "",
    peakIndex >= 0 ? labels[peakIndex] : undefined,
  );

  const all = rows.flatMap((r) => r.series);
  const tip = current && {
    x:
      ((iso((current.u0 + current.u1) / 2, (current.v0 + current.v1) / 2, 0)[0] - minX) /
        vbW) *
      100,
    y: ((iso(current.u0, current.v0, current.height)[1] - minY) / vbH) * 100,
  };

  return (
    <MotionConfig reducedMotion="user">
      <Shell className={cn("max-w-xl", className)}>
        <ShellHeader
          icon={Cube}
          title={title}
          subtitle={subtitle}
          aside={
            aside && (
              <div className="text-end">
                <p className="text-xl font-medium tracking-tight tabular-nums">
                  {aside.value}
                  {aside.caption && (
                    <span className="ms-1 text-xs font-normal tracking-normal text-muted-foreground">
                      {aside.caption}
                    </span>
                  )}
                </p>
                {aside.flag && (
                  <p
                    className={cn(
                      "font-mono text-xs tabular-nums",
                      aside.tone === "negative" ? "text-negative" : "text-warning",
                    )}
                  >
                    {aside.flag}
                  </p>
                )}
              </div>
            )
          }
        />
        <Panel className="p-4">
          <div
            ref={ref}
            tabIndex={0}
            role="group"
            aria-label={text.instructions(title)}
            onKeyDown={onKeyDown}
            onBlur={() => fromKeyboard && setActive(null)}
            className="relative rounded-xl outline-offset-4"
          >
            {/* The floor runs left to right in every language; labels keep their own direction. */}
            <svg
              direction="ltr"
              key={measured ? "measured" : "guess"}
              visibility={measured ? undefined : "hidden"}
              role="img"
              aria-label={summary}
              viewBox={`${round(minX)} ${round(minY)} ${vbW} ${vbH}`}
              className="block h-auto w-full [&_text]:[unicode-bidi:plaintext]"
              onPointerLeave={() => select(null, false)}
            >
              <defs>
                <pattern
                  id={`${uid}-stripe`}
                  width="6"
                  height="6"
                  patternUnits="userSpaceOnUse"
                  patternTransform="rotate(45)"
                >
                  <rect width="2" height="6" fill="white" opacity="0.14" />
                </pattern>
                <pattern
                  id={`${uid}-dots`}
                  width="5"
                  height="5"
                  patternUnits="userSpaceOnUse"
                >
                  <circle cx="2.5" cy="2.5" r="0.9" fill="white" opacity="0.28" />
                </pattern>
              </defs>

              {/* Floor plate with a thin front edge. */}
              <path
                d={path([
                  plate[3],
                  plate[2],
                  iso(n + PLATE, depth + PLATE, -THICK),
                  iso(-PLATE, depth + PLATE, -THICK),
                ])}
                className="fill-foreground/[0.08]"
              />
              <path
                d={path([
                  plate[2],
                  plate[1],
                  iso(n + PLATE, -PLATE, -THICK),
                  iso(n + PLATE, depth + PLATE, -THICK),
                ])}
                className="fill-foreground/[0.11]"
              />
              <path d={path([...plate])} className="fill-foreground/[0.05]" />

              {labels.map((label, i) => {
                if (i % labelEvery) {
                  return null;
                }
                const [x, y] = iso(i + 0.5, depth + PLATE + 0.2, -THICK);
                const on = active?.index === i;
                return (
                  <text
                    key={i}
                    x={x}
                    y={y}
                    dy="0.9em"
                    style={{ fontSize, textAnchor: "end" }}

                    className={cn(
                      "font-mono transition-colors duration-150",
                      on ? "fill-foreground" : "fill-muted-foreground",
                      fromKeyboard && "duration-0",
                    )}
                  >
                    {label}
                  </text>
                );
              })}

              {drawOrder.map((p) => {
                const dim =
                  active !== null && (active.row !== p.row || active.index !== p.index);
                const last = p.segments.findLastIndex((s) => s.h1 > s.h0);
                return (
                  <g
                    key={`${p.row}-${p.index}`}
                    className={cn(
                      "transition-opacity duration-150",
                      dim && "opacity-35",
                      fromKeyboard && "duration-0",
                    )}
                    onPointerEnter={() => select({ row: p.row, index: p.index }, false)}
                    onClick={() => select({ row: p.row, index: p.index }, false)}
                  >
                    {p.segments.map((s, k) => {
                      if (s.h1 <= s.h0) {
                        return null;
                      }
                      const full = faces(p, s.h0, s.h1, k === last, 1);
                      // Rise from a sliver, not from nothing.
                      const from = faces(p, s.h0, s.h1, k === last, 0.04);
                      const transition = reduce
                        ? instant
                        : {
                            duration: 0.5,
                            ease: EASE_OUT,
                            delay: p.index * 0.03 + (p.row === "front" ? 0.08 : 0),
                          };
                      const c = s.series.color;
                      const shades = [
                        { d: full.left, from: from.left, fill: c, tex: "stripe" },
                        {
                          d: full.right,
                          from: from.right,
                          fill: `color-mix(in oklab, ${c}, black 28%)`,
                          tex: "stripe",
                        },
                        {
                          d: full.top,
                          from: from.top,
                          fill: `color-mix(in oklab, ${c}, white 30%)`,
                          tex: "dots",
                        },
                      ];
                      return shades.map((f, j) =>
                        f.d && f.from ? (
                          <g key={`${s.series.id}-${j}`}>
                            <motion.path
                              initial={reduce ? false : { d: f.from }}
                              animate={{ d: f.d }}
                              transition={transition}
                              style={{ fill: f.fill }}
                            />
                            <motion.path
                              initial={reduce ? false : { d: f.from }}
                              animate={{ d: f.d }}
                              transition={transition}
                              fill={`url(#${uid}-${f.tex})`}
                            />
                          </g>
                        ) : null,
                      );
                    })}
                  </g>
                );
              })}
            </svg>

            <AnimatePresence>
              {current && tip && (
                <div
                  key="tip"
                  className="pointer-events-none absolute z-10"
                  style={{
                    left: `clamp(0px, calc(${round(tip.x)}% + 14px), calc(100% - 9.5rem))`,
                    top: `max(0px, calc(${round(tip.y)}% - 1.5rem))`,
                  }}
                >
                  <motion.div
                    initial={fromKeyboard ? false : { opacity: 0, scale: 0.97 }}
                    animate={{ opacity: 1, scale: 1, transition: enter }}
                    exit={{ opacity: 0, transition: exit }}
                    className="w-max max-w-[9.5rem] min-w-28 origin-top-left rounded-xl bg-surface-raised px-3 py-2 text-xs"
                  >
                    <p className="text-muted-foreground">{labels[current.index]}</p>
                    {current.segments.length === 1 ? (
                      <p className="font-mono text-foreground tabular-nums">
                        {format(current.total)} ·{" "}
                        {current.segments[0].series.label.toLowerCase()}
                      </p>
                    ) : (
                      <>
                        {[...current.segments].reverse().map(({ series: s }) => (
                          <p
                            key={s.id}
                            className="flex items-center gap-2 text-muted-foreground"
                          >
                            <span
                              aria-hidden="true"
                              className="size-2 rounded-[2px]"
                              style={{ background: s.color }}
                            />
                            <span className="flex-1 truncate">{s.label}</span>
                            <span className="font-mono text-foreground tabular-nums">
                              {format(s.values[current.index] ?? 0)}
                            </span>
                          </p>
                        ))}
                        <p className="mt-1 flex justify-between gap-2 font-medium">
                          {text.total}
                          <span className="font-mono tabular-nums">
                            {format(current.total)}
                          </span>
                        </p>
                      </>
                    )}
                  </motion.div>
                </div>
              )}
            </AnimatePresence>
          </div>

          <div className={legendRow}>
            {rows.map((r, i) => (
              <span key={r.row} className="contents">
                {i > 0 && (
                  <span aria-hidden="true" className="h-3 w-px bg-foreground/15" />
                )}
                {r.series.map((s) => (
                  <span key={s.id} className="flex items-center gap-1.5">
                    <span
                      aria-hidden="true"
                      className="size-2.5 rounded-[3px]"
                      style={{ background: s.color }}
                    />
                    {s.label}
                  </span>
                ))}
              </span>
            ))}
          </div>

          <div className="pointer-events-none sr-only">
            <table>
              <caption className="sr-only">{title}</caption>
              <thead>
                <tr>
                  <th scope="col">{text.period}</th>
                  {all.map((s) => (
                    <th key={s.id} scope="col">
                      {s.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {labels.map((label, i) => (
                  <tr key={i}>
                    <th scope="row">{label}</th>
                    {all.map((s) => (
                      <td key={s.id}>{format(s.values[i] ?? 0)}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p role="status" aria-live="polite" className="sr-only">
            {fromKeyboard && current
              ? text.reading(
                  labels[current.index],
                  current.row,
                  current.segments
                    .map(
                      ({ series: s }) =>
                        `${s.label} ${format(s.values[current.index] ?? 0)}`,
                    )
                    .join(", "),
                )
              : ""}
          </p>
        </Panel>
      </Shell>
    </MotionConfig>
  );
}

/** The visible faces of one neutral placeholder prism. */
function skeletonPrismFaces(
  u0: number,
  u1: number,
  v0: number,
  v1: number,
  height: number,
) {
  return {
    left: path([
      iso(u0, v1, 0),
      iso(u1, v1, 0),
      iso(u1, v1, height),
      iso(u0, v1, height),
    ]),
    right: path([
      iso(u1, v1, 0),
      iso(u1, v0, 0),
      iso(u1, v0, height),
      iso(u1, v1, height),
    ]),
    top: path([
      iso(u0, v0, height),
      iso(u1, v0, height),
      iso(u1, v1, height),
      iso(u0, v1, height),
    ]),
  };
}

function IsoBarsSkeleton({
  labels,
  back,
  front,
  title,
  subtitle,
  aside,
  skeleton,
  strings,
  className,
}: Omit<IsoBarsProps, "loading">) {
  const text = useLabels("iso-bars", defaultLabels, strings);
  const n = Math.max(1, skeleton?.count ?? labels?.length ?? 10);
  const hasFront = front === null || (front?.length ?? 0) > 0;
  const depth = (hasFront ? ROW_V.front : 0) + 1;
  const maxH = Math.min(Math.max((n + depth) * K * 0.4, 140), 280);
  const plate = [
    iso(-PLATE, -PLATE, 0),
    iso(n + PLATE, -PLATE, 0),
    iso(n + PLATE, depth + PLATE, 0),
    iso(-PLATE, depth + PLATE, 0),
  ] as const;
  const maxX = plate[1][0] + 4;
  // Same label-fit solve as the loaded chart, around a representative panel
  // width. Stale labels refine it; first loads assume date-like period labels.
  const width = 560;
  const longestLabel =
    labels?.reduce((longest, label) => Math.max(longest, label.length), 0) ?? 5;
  const labelPx = longestLabel * 6.2 + 4;
  const fitW = Math.max(width, labelPx + 120);
  const labelX = iso(0.5, depth + PLATE + 0.2, 0)[0];
  const minX = Math.min(
    plate[3][0] - 4,
    (labelX * fitW - labelPx * maxX) / (fitW - labelPx),
  );
  const vbW = round(maxX - minX);
  const scale = fitW / vbW;
  const fontSize = round(10 / scale);
  const maxY = plate[2][1] + THICK + fontSize * 1.6;
  const labelEvery = Math.max(1, Math.ceil(24 / (K * scale)));
  const rows: Array<IsoRow> = hasFront ? ["back", "front"] : ["back"];

  // The tallest placeholder sits where stale data had its peak when known.
  // That position is only a layout hint; the heights drawn remain neutral.
  const fallbackPeak = {
    row: "back" as IsoRow,
    index: Math.max(0, Math.round((n - 1) * 0.62)),
  };
  let peak = fallbackPeak;
  let peakTotal = 0;
  const collectPeak = (row: IsoRow, series: Array<IsoSeries> | null | undefined) => {
    if (!series) {
      return;
    }
    for (let index = 0; index < n; index++) {
      const total = series.reduce(
        (sum, entry) => sum + Math.max(0, entry.values[index] ?? 0),
        0,
      );
      if (total > peakTotal) {
        peakTotal = total;
        peak = { row, index };
      }
    }
  };
  collectPeak("back", back);
  collectPeak("front", front);

  const prisms = rows
    .flatMap((row) =>
      Array.from({ length: n }, (_, index) => {
        const wave = 0.5 + 0.5 * Math.sin(index * 1.31 + (row === "front" ? 0.9 : 0.2));
        const share = row === "front" ? 0.28 + wave * 0.18 : 0.46 + wave * 0.24;
        return {
          row,
          index,
          u0: index + INSET,
          u1: index + 1 - INSET,
          v0: ROW_V[row] + INSET,
          v1: ROW_V[row] + 1 - INSET,
          height: row === peak.row && index === peak.index ? maxH : maxH * share,
        };
      }),
    )
    .sort((a, b) => a.u0 + a.v0 - (b.u0 + b.v0));
  const minY =
    Math.min(
      plate[0][1],
      ...prisms.map((prism) => iso(prism.u0, prism.v0, prism.height)[1]),
    ) - 8;
  const vbH = round(maxY - minY);
  const legendCount =
    (back?.length ?? 4) + (front === undefined ? 0 : (front?.length ?? 2));

  return (
    <Shell className={cn("max-w-xl", className)}>
      <ShellHeader
        icon={Cube}
        title={title}
        subtitle={subtitle}
        aside={
          aside !== undefined ? (
            <div className="flex flex-col items-end gap-1.5">
              <Skeleton className="h-6 w-20" />
              <Skeleton className="h-3 w-16" />
            </div>
          ) : undefined
        }
      />
      <SkeletonGroup label={text.loading}>
        <Panel aria-hidden="true" className="p-4">
          <svg
            direction="ltr"
            viewBox={`${round(minX)} ${round(minY)} ${vbW} ${vbH}`}
            className="block h-auto w-full animate-pulse overflow-visible motion-reduce:animate-none"
          >
            {/* Floor plate with a thin front edge. */}
            <path
              d={path([
                plate[3],
                plate[2],
                iso(n + PLATE, depth + PLATE, -THICK),
                iso(-PLATE, depth + PLATE, -THICK),
              ])}
              className="fill-foreground/[0.08]"
            />
            <path
              d={path([
                plate[2],
                plate[1],
                iso(n + PLATE, -PLATE, -THICK),
                iso(n + PLATE, depth + PLATE, -THICK),
              ])}
              className="fill-foreground/[0.11]"
            />
            <path d={path([...plate])} className="fill-foreground/[0.05]" />

            {prisms.map((prism) => {
              const faces = skeletonPrismFaces(
                prism.u0,
                prism.u1,
                prism.v0,
                prism.v1,
                prism.height,
              );
              return (
                <g key={`${prism.row}-${prism.index}`}>
                  <path d={faces.left} className="fill-foreground/[0.07]" />
                  <path d={faces.right} className="fill-foreground/[0.11]" />
                  <path d={faces.top} className="fill-foreground/[0.14]" />
                </g>
              );
            })}

            {Array.from({ length: n }, (_, index) => {
              if (index % labelEvery) {
                return null;
              }
              const [x, y] = iso(index + 0.5, depth + PLATE + 0.2, -THICK);
              return (
                <rect
                  key={index}
                  x={x - 24}
                  y={y + 4}
                  width={24}
                  height={7}
                  rx={3.5}
                  className="fill-foreground/[0.08]"
                />
              );
            })}
          </svg>

          {legendCount > 0 && (
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
              {Array.from({ length: legendCount }, (_, i) => (
                <Skeleton key={i} className="h-3 w-16 rounded-full" />
              ))}
            </div>
          )}
        </Panel>
      </SkeletonGroup>
    </Shell>
  );
}
