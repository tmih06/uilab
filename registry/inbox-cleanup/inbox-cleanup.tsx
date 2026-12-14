// uilab (https://uilab.tmih06.com) · MIT License
// Copyright (c) 2026 TUFFUI contributors
// Copyright (c) 2026 tmih06
"use client";

import { useLabels, useLocale } from "@/components/ui/i18n";
import { Broom, Check, Sparkle } from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import { AnimatePresence, MotionConfig, motion, useReducedMotion } from "motion/react";
import { useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/action-button";
import { RollingNumber } from "@/components/ui/rolling-number";
import { StatusPill } from "@/components/ui/status-pill";
import { Panel, Shell, ShellHeader } from "@/components/ui/surface";
import { Skeleton, SkeletonGroup } from "@/components/ui/loading-skeleton";
import { CSS_EASE_OUT, EASE_OUT, enter, exit } from "@/lib/motion-tokens";
import { cn } from "@/lib/utils";

export type InboxSender = {
  id: string;
  /** Newsletter or sender name, e.g. "The Daily Brief". */
  name: string;
  /** Emails a week, averaged over the period. */
  perWeek: number;
  /** Share of those emails opened, 0–1. */
  openRate: number;
};

/** Senders at or above `minPerWeek` and below `maxOpenRate` are in the zone. */
export type InboxZone = { minPerWeek: number; maxOpenRate: number };

export type InboxCleanupStats = {
  /** Senders in the zone. */
  count: number;
  /** Emails a week from those senders. */
  perWeek: number;
  /** Emails a week from them you don't open. */
  skippedPerWeek: number;
  zone: InboxZone;
};

export type InboxCleanupLabels = {
  /** Screen-reader announcement while sender data is loading. */
  loading: string;
  /** "1 sender", "40 senders". */
  senders: (count: number) => string;
  inZone: string;
  /** After an open rate, e.g. "2% open". */
  open: string;
  /** Default summary once ready, and when the zone is empty. */
  summary: (stats: InboxCleanupStats, openRate: string) => React.ReactNode;
  empty: string;
  /** Default text while analyzing. */
  analyzing: (count: number) => string;
  /** Screen-reader name of the chart. */
  chart: (chartTitle: string, count: number) => string;
  /** Screen-reader text for one sender. */
  sender: (sender: {
    name: string;
    perWeek: string;
    openRate: string;
    state: "out" | "selected" | "kept";
  }) => string;
  /** Screen-reader summary of the zone. */
  zone: (count: number, minPerWeek: string, openRate: string) => string;
  minPerWeek: string;
  minPerWeekValue: (perWeek: string) => string;
  maxOpenRate: string;
  maxOpenRateValue: (openRate: string) => string;
  list: (zoneLabel: string) => string;
  keepAll: string;
  digest: string;
  /** Unsubscribe button: `count` is the live number to place in the text. */
  unsubscribe: (selected: number, count: React.ReactNode) => React.ReactNode;
  unsubscribeLabel: (selected: number) => string;
};

/** Narrow an arbitrary string to a key the dictionary actually has. */
function isKeyOf<T extends object>(
  key: string,
  dict: T,
): key is Extract<keyof T, string> {
  return Object.hasOwn(dict, key);
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

const defaultLabels: InboxCleanupLabels = {
  loading: "Loading inbox senders",
  senders: (n) => plural(n, "sender"),
  inZone: "in zone",
  open: "open",
  summary: (s, rate) => (
    <>
      {plural(s.count, "sender")} send {num(s.zone.minPerWeek)}+ emails a week and you
      open under {rate}. That&apos;s ~{Math.round(s.skippedPerWeek)} emails a week you
      skip.
    </>
  ),
  empty: "No sender is in the zone. Widen it to find newsletters to cut.",
  analyzing: (n) => `Plotting ${plural(n, "sender")} by volume and opens…`,
  chart: (title, n) =>
    `${title}: ${plural(n, "sender")}. Arrow keys move between senders; Enter or Space checks a sender in the zone.`,
  sender: ({ name, perWeek, openRate, state }) =>
    `${name}: ${perWeek}, ${openRate} opened${
      state === "selected"
        ? ", in the zone, will unsubscribe"
        : state === "kept"
          ? ", in the zone, kept"
          : ""
    }.`,
  zone: (n, minPerWeek, rate) =>
    `${plural(n, "sender")} in the zone: ${minPerWeek} or more emails a week, under ${rate} opened. `,
  minPerWeek: "Fewest emails a week in the zone",
  minPerWeekValue: (v) => `${v} or more`,
  maxOpenRate: "Highest open rate in the zone",
  maxOpenRateValue: (v) => `under ${v} opened`,
  list: (zoneLabel) => `${zoneLabel}: senders`,
  keepAll: "Keep all",
  digest: "Digest instead",
  unsubscribe: (_, count) => <>Unsubscribe from{count}</>,
  unsubscribeLabel: (n) => `Unsubscribe from ${plural(n, "sender")}`,
};

export type InboxCleanupSkeletonOptions = {
  /** Number of sender-dot placeholders before the real cardinality is known. */
  count?: number;
};

export type InboxCleanupProps = {
  /** Pass null while the senders are loading. */
  senders: Array<InboxSender> | null;
  /** Force the initial-data skeleton while refetching, even when stale senders are available. */
  loading?: boolean;
  /** Shape hints for the loading state. */
  skeleton?: InboxCleanupSkeletonOptions;
  zone?: InboxZone;
  defaultZone?: InboxZone;
  /** Called while a zone edge is dragged or moved with the keyboard. */
  onZoneChange?: (zone: InboxZone) => void;
  /** Shows the two zone handles. */
  adjustable?: boolean;
  /** Controlled selection. Only ids inside the zone count. */
  selectedIds?: Array<string>;
  /** Starting selection when uncontrolled. Omitted, every sender in the zone starts checked. */
  defaultSelectedIds?: Array<string>;
  onSelectedChange?: (ids: Array<string>) => void;
  /** Sender the agent points at: its tooltip shows until someone hovers another dot. */
  highlightedId?: string | null;
  /** Emails a week, `[min, max]` of the x axis. */
  xDomain?: [number, number];
  xTicks?: Array<number>;
  /** Open rate, `[min, max]` of the log y axis, 0–1. */
  yDomain?: [number, number];
  yTicks?: Array<number>;
  /** Agent text above the chart. A function gets the live zone stats. */
  summary?: React.ReactNode | ((stats: InboxCleanupStats) => React.ReactNode);
  /** `"analyzing"` plots grey dots only: no zone, list or actions yet. */
  status?: "analyzing" | "ready";
  /** Shown in place of the summary while analyzing. */
  analyzingText?: React.ReactNode;
  /** Shows the list of senders in the zone, with checkboxes. */
  list?: boolean;
  onUnsubscribe?: (ids: Array<string>) => void;
  onKeep?: () => void;
  onDigest?: (ids: Array<string>) => void;
  icon?: Icon;
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  /** Chart heading, left of the header row. */
  chartTitle?: string;
  /** Period label, right of the header row. */
  period?: string;
  zoneLabel?: string;
  formatPerWeek?: (perWeek: number) => string;
  formatOpenRate?: (openRate: number) => string;
  formatXTick?: (value: number, index: number, ticks: Array<number>) => string;
  formatYTick?: (value: number) => string;
  /** Dots fade and scale in on mount. Skipped with reduced motion. */
  intro?: boolean;
  /** BCP 47 locale for the default percentages, e.g. `he-IL`. */
  locale?: string;
  /** Your own UI strings, for translating. */
  labels?: Partial<InboxCleanupLabels>;
  className?: string;
};

const PAD = { top: 14, right: 10, bottom: 24, left: 38 };
const HIT = 18;

// The pointer handlers live on the svg itself, so currentTarget is the svg element.
const localPoint = (e: React.PointerEvent) => {
  const rect = e.currentTarget.getBoundingClientRect();
  return [e.clientX - rect.left, e.clientY - rect.top] as const;
};

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const r1 = (v: number) => Math.round(v * 10) / 10;
const n2 = (v: number) => Math.round(v * 100) / 100;

const num = (v: number) => (Number.isInteger(r1(v)) ? String(r1(v)) : r1(v).toFixed(1));
const defaultPerWeek = (v: number) => `${num(v)} / wk`;
const percent = (locale: string, v: number) =>
  new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 0 }).format(v);
const defaultOpenRate = (locale: string) => (v: number) => {
  const p = v * 100;
  if (p > 0 && p < 1) {
    return `<${percent(locale, 0.01)}`;
  }
  return percent(locale, Math.round(p) / 100);
};
const defaultXTick = (v: number, i: number, ticks: Array<number>) =>
  i === ticks.length - 1 ? `${num(v)} / wk` : num(v);
const defaultYTick = (locale: string) => (v: number) =>
  percent(locale, Math.round(v * 100) / 100);

export function inZone(sender: InboxSender, zone: InboxZone) {
  return sender.perWeek >= zone.minPerWeek && sender.openRate < zone.maxOpenRate;
}

function InboxCleanupSkeleton({
  senders,
  zone: zoneProp,
  defaultZone = { minPerWeek: 4, maxOpenRate: 0.1 },
  xDomain = [0, 12],
  xTicks,
  yDomain = [0.01, 1],
  yTicks = [1, 0.5, 0.25, 0.1],
  adjustable = true,
  list = true,
  onUnsubscribe,
  onKeep,
  onDigest,
  icon = Broom,
  title = "Inbox cleanup",
  subtitle,
  chartTitle = "Volume × opens",
  period = "Last 90 days",
  skeleton,
  labels: labelOverrides,
  className,
}: Omit<InboxCleanupProps, "loading">) {
  const labels = useLabels("inbox-cleanup", defaultLabels, labelOverrides);
  const count = Math.max(1, skeleton?.count ?? senders?.length ?? 24);
  const height = 224;
  const width = 640;
  const [x0, x1] = xDomain;
  const [ylo, yhi] = yDomain;
  const plotL = PAD.left;
  const plotR = width - PAD.right;
  const plotT = PAD.top;
  const plotB = height - PAD.bottom;
  const sx = (v: number) =>
    plotL + ((clamp(v, x0, x1) - x0) / (x1 - x0 || 1)) * (plotR - plotL);
  const ly = (v: number) => Math.log10(clamp(v, ylo, yhi));
  const sy = (v: number) =>
    plotT + ((ly(yhi) - ly(v)) / (ly(yhi) - ly(ylo) || 1)) * (plotB - plotT);
  const zone = zoneProp ?? defaultZone;
  const zx = n2(sx(zone.minPerWeek));
  const zy = n2(sy(zone.maxOpenRate));
  const zw = Math.max(0, plotR - zx);
  const zh = Math.max(0, plotB - zy);
  const dots = Array.from({ length: count }, (_, i) => ({
    x: plotL + 18 + (((i * 67) % 100) / 100) * (plotR - plotL - 34),
    y: 18 + (((i * 41) % 100) / 100) * (plotB - 34),
  }));
  const rows = Math.min(4, count);

  return (
    <Shell className={cn("max-w-2xl", className)}>
      <ShellHeader
        icon={icon}
        title={title}
        subtitle={subtitle ?? <Skeleton className="h-4 w-32" />}
        aside={<Skeleton className="h-6 w-16 rounded-full" />}
      />
      <SkeletonGroup label={labels.loading}>
        <Panel aria-hidden="true" className="p-4 @max-sm:p-3 @lg:p-5">
          <div className="mb-4 flex min-h-5 items-start gap-2 text-[0.8125rem]">
            <Sparkle
              weight="fill"
              aria-hidden="true"
              className="mt-0.5 size-4 shrink-0 text-muted-foreground"
            />
            <div className="min-w-0 flex-1">
              <Skeleton className="mt-0.5 h-4 w-4/5" />
            </div>
          </div>

          <div className="mb-2 flex items-baseline justify-between gap-3">
            <h4 className="text-[0.6875rem] font-medium tracking-[0.08em] uppercase rtl:tracking-normal">
              {chartTitle}
            </h4>
            <p className="shrink-0 font-mono text-[0.625rem] tracking-[0.06em] text-muted-foreground uppercase rtl:tracking-normal">
              {period}
            </p>
          </div>

          <div dir="ltr" className="relative w-full" style={{ height }}>
            <svg
              viewBox={`0 0 ${width} ${height}`}
              preserveAspectRatio="none"
              aria-hidden="true"
              className="absolute inset-0 block size-full animate-pulse overflow-visible text-foreground/20 motion-reduce:animate-none"
            >
              {yTicks.map((t) => {
                const y = n2(sy(t));
                return (
                  <g key={t}>
                    <line
                      x1={plotL}
                      x2={plotR}
                      y1={y}
                      y2={y}
                      className="stroke-foreground/[0.07]"
                    />
                    <rect
                      x={4}
                      y={y - 4}
                      width={22}
                      height={8}
                      rx={4}
                      fill="currentColor"
                      opacity={0.55}
                    />
                  </g>
                );
              })}
              {(xTicks ?? [0, 4, 8, 12]).map((t) => {
                const x = n2(sx(t));
                return (
                  <rect
                    key={t}
                    x={x - 10}
                    y={plotB + 10}
                    width={20}
                    height={8}
                    rx={4}
                    fill="currentColor"
                    opacity={0.55}
                  />
                );
              })}
              {zw > 0 && zh > 0 && (
                <rect
                  x={zx + 0.75}
                  y={zy + 0.75}
                  width={Math.max(0, zw - 1.5)}
                  height={zh + 8}
                  rx={8}
                  className="fill-brand/[0.06] stroke-brand/25"
                  strokeWidth={1.25}
                  strokeDasharray="4 3"
                />
              )}
              {adjustable && zw > 0 && zh > 0 && (
                <>
                  <rect
                    x={zx - 2}
                    y={zy + 10}
                    width={4}
                    height={16}
                    rx={2}
                    fill="currentColor"
                  />
                  <rect
                    x={zx + 10}
                    y={zy - 2}
                    width={16}
                    height={4}
                    rx={2}
                    fill="currentColor"
                  />
                </>
              )}
              {dots.map((dot, i) => (
                <circle key={i} cx={n2(dot.x)} cy={n2(dot.y)} r={5} fill="currentColor" />
              ))}
            </svg>
          </div>
        </Panel>

        {list && (
          <Panel aria-hidden="true" className="mt-1.5 p-1.5">
            <ul aria-hidden="true">
              {Array.from({ length: rows }, (_, i) => (
                <li key={i} className="flex h-9 items-center gap-3 rounded-xl px-2.5">
                  <span className="size-4 shrink-0 rounded-[5px] bg-tint-strong" />
                  <Skeleton className="h-3.5 w-32 flex-1" />
                  <Skeleton className="h-3 w-14" />
                  <Skeleton className="h-3 w-12" />
                </li>
              ))}
            </ul>
          </Panel>
        )}

        {(onUnsubscribe || onKeep || onDigest) && (
          <div
            className="flex flex-wrap items-center justify-end gap-2 ps-1 pe-1 pt-2 pb-0.5"
            aria-hidden="true"
          >
            {onKeep && <Skeleton className="h-9 w-20 rounded-full" />}
            {onDigest && <Skeleton className="h-9 w-28 rounded-full" />}
            {onUnsubscribe && (
              <Skeleton className="h-9 w-36 rounded-full @max-sm:w-full" />
            )}
          </div>
        )}
      </SkeletonGroup>
    </Shell>
  );
}

/**
 * An agent's answer to "which newsletters should I unsubscribe from?": every
 * sender on a volume × opens scatter, with the high-volume, rarely opened
 * corner hatched as the unsubscribe zone and its senders listed to confirm.
 */
export function InboxCleanup({
  senders,
  loading = false,
  skeleton,
  ...props
}: InboxCleanupProps) {
  if (loading || senders === null) {
    return <InboxCleanupSkeleton {...props} senders={senders} skeleton={skeleton} />;
  }
  return <InboxCleanupLoaded {...props} senders={senders} />;
}

function InboxCleanupLoaded({
  senders,
  zone: zoneProp,
  defaultZone = { minPerWeek: 4, maxOpenRate: 0.1 },
  onZoneChange,
  adjustable = true,
  selectedIds: selectedProp,
  defaultSelectedIds,
  onSelectedChange,
  highlightedId = null,
  xDomain = [0, 12],
  xTicks,
  yDomain = [0.01, 1],
  yTicks = [1, 0.5, 0.25, 0.1],
  summary,
  status = "ready",
  analyzingText,
  list = true,
  onUnsubscribe,
  onKeep,
  onDigest,
  icon = Broom,
  title = "Inbox cleanup",
  subtitle,
  chartTitle = "Volume × opens",
  period = "Last 90 days",
  zoneLabel = "Unsubscribe zone",
  formatPerWeek = defaultPerWeek,
  formatOpenRate: formatOpenRateProp,
  formatXTick = defaultXTick,
  formatYTick: formatYTickProp,
  intro = true,
  locale: localeProp,
  labels: labelOverrides,
  className,
}: Omit<InboxCleanupProps, "senders" | "loading" | "skeleton"> & {
  senders: Array<InboxSender>;
}) {
  const locale = useLocale(localeProp);
  const labels = useLabels("inbox-cleanup", defaultLabels, labelOverrides);
  const formatOpenRate = formatOpenRateProp ?? defaultOpenRate(locale);
  const formatYTick = formatYTickProp ?? defaultYTick(locale);
  const reduce = useReducedMotion();
  const uid = useId().replaceAll(/[^a-zA-Z0-9_-]/g, "");
  const hatchId = `ic-hatch-${uid}`;
  const clipId = `ic-clip-${uid}`;
  const summaryId = `ic-summary-${uid}`;
  const boxRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  // The SVG is drawn in CSS pixels, so text and dots keep their size at any width.
  const [width, setWidth] = useState(520);
  useEffect(() => {
    const el = boxRef.current;
    if (!el) {
      return;
    }
    const ro = new ResizeObserver(([entry]) => {
      setWidth(Math.round(entry.contentRect.width));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const height = Math.round(clamp(width * 0.48, 184, 248));

  const [innerZone, setInnerZone] = useState(defaultZone);
  const zone = zoneProp ?? innerZone;
  const setZone = (z: InboxZone) => {
    if (!zoneProp) {
      setInnerZone(z);
    }
    onZoneChange?.(z);
  };

  // Uncontrolled selection keeps the unchecked ids, so senders that enter the
  // zone later start checked.
  const [excluded, setExcluded] = useState<Array<string>>(() =>
    defaultSelectedIds
      ? senders.filter((s) => !defaultSelectedIds.includes(s.id)).map((s) => s.id)
      : [],
  );
  const ready = status === "ready";
  const zoneSenders = ready ? senders.filter((s) => inZone(s, zone)) : [];
  const zoneIds = new Set(zoneSenders.map((s) => s.id));
  const isSelected = (id: string) =>
    zoneIds.has(id) &&
    (selectedProp ? selectedProp.includes(id) : !excluded.includes(id));
  const selected = zoneSenders.filter((s) => isSelected(s.id)).map((s) => s.id);

  const toggle = (id: string) => {
    if (!zoneIds.has(id)) {
      return;
    }
    const next = isSelected(id) ? selected.filter((x) => x !== id) : [...selected, id];
    if (!selectedProp) {
      setExcluded((ex) => (isSelected(id) ? [...ex, id] : ex.filter((x) => x !== id)));
    }
    onSelectedChange?.(next);
  };

  const [hoverId, setHoverId] = useState<string | null>(null);
  const [focusId, setFocusId] = useState<string | null>(null);
  const [dragging, setDragging] = useState<"x" | "y" | null>(null);

  // The zone reveal staggers its dots once; later toggles answer at once.
  const [prevReady, setPrevReady] = useState(ready);
  const [staggering, setStaggering] = useState(false);
  if (prevReady !== ready) {
    setPrevReady(ready);
    setStaggering(ready && intro && !reduce);
  }

  // Scales.
  const [x0, x1] = xDomain;
  const [ylo, yhi] = yDomain;
  const plotL = PAD.left;
  const plotR = width - PAD.right;
  const plotT = PAD.top;
  const plotB = height - PAD.bottom;
  const sx = (v: number) =>
    plotL + ((clamp(v, x0, x1) - x0) / (x1 - x0)) * (plotR - plotL);
  const ly = (v: number) => Math.log10(clamp(v, ylo, yhi));
  const sy = (v: number) =>
    plotT + ((ly(yhi) - ly(v)) / (ly(yhi) - ly(ylo))) * (plotB - plotT);
  const invX = (px: number) => x0 + ((px - plotL) / (plotR - plotL)) * (x1 - x0);
  const invY = (py: number) =>
    10 ** (ly(yhi) - ((py - plotT) / (plotB - plotT)) * (ly(yhi) - ly(ylo)));

  const ticksX = xTicks ?? [0, 1, 2, 3].map((i) => x0 + ((x1 - x0) * i) / 3);
  const maxPerWeek = Math.max(x1, 1);
  const radius = (s: InboxSender) =>
    3 + 2.5 * Math.sqrt(clamp(s.perWeek, 0, maxPerWeek) / maxPerWeek);

  // Left to right, then top to bottom: the arrow-key order.
  const ordered = [...senders].sort(
    (a, b) => a.perWeek - b.perWeek || b.openRate - a.openRate,
  );
  const dots = ordered.map((s, i) => ({
    s,
    i,
    cx: n2(sx(s.perWeek)),
    cy: n2(sy(s.openRate)),
    r: radius(s),
  }));
  const dotById = new Map(dots.map((d) => [d.s.id, d]));

  const activeId = dragging ? null : (hoverId ?? highlightedId);
  const active = activeId ? (dotById.get(activeId) ?? null) : null;
  const tabId =
    (focusId && dotById.has(focusId) ? focusId : null) ??
    zoneSenders[0]?.id ??
    ordered[0]?.id;

  // Zone geometry.
  const zx = n2(sx(zone.minPerWeek));
  const zy = n2(sy(zone.maxOpenRate));
  const zw = Math.max(0, plotR - zx);
  const zh = Math.max(0, plotB - zy);

  const perWeekTotal = zoneSenders.reduce((a, s) => a + s.perWeek, 0);
  const stats: InboxCleanupStats = {
    count: zoneSenders.length,
    perWeek: perWeekTotal,
    skippedPerWeek: zoneSenders.reduce((a, s) => a + s.perWeek * (1 - s.openRate), 0),
    zone,
  };
  const summaryNode =
    typeof summary === "function"
      ? summary(stats)
      : (summary ??
        (stats.count
          ? labels.summary(stats, formatOpenRate(zone.maxOpenRate))
          : labels.empty));

  const describe = (s: InboxSender) =>
    labels.sender({
      name: s.name,
      perWeek: formatPerWeek(s.perWeek),
      openRate: formatOpenRate(s.openRate),
      state: zoneIds.has(s.id) ? (isSelected(s.id) ? "selected" : "kept") : "out",
    });

  // Pointer: the nearest dot within reach, so small dots stay easy to hit.
  const nearest = (px: number, py: number) => {
    let best: string | null = null;
    let bestD = HIT * HIT;
    for (const d of dots) {
      const dd = (d.cx - px) ** 2 + (d.cy - py) ** 2;
      if (dd <= bestD) {
        bestD = dd;
        best = d.s.id;
      }
    }
    return best;
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (dragging) {
      const [px, py] = localPoint(e);
      if (dragging === "x") {
        const v = clamp(Math.round(invX(px) * 2) / 2, x0 + 0.5, x1 - 0.5);
        if (v !== zone.minPerWeek) {
          setZone({ ...zone, minPerWeek: v });
        }
      } else {
        const raw = invY(py);
        const step = raw < 0.1 ? 0.005 : 0.01;
        const v = clamp(Math.round(raw / step) * step, ylo * 1.5, yhi * 0.9);
        const vv = Math.round(v * 1000) / 1000;
        if (vv !== zone.maxOpenRate) {
          setZone({ ...zone, maxOpenRate: vv });
        }
      }
      return;
    }
    if (e.pointerType !== "mouse" && e.type === "pointermove") {
      return;
    }
    const [px, py] = localPoint(e);
    setHoverId(nearest(px, py));
  };

  const onPointerDown = (e: React.PointerEvent) => {
    const [px, py] = localPoint(e);
    const id = nearest(px, py);
    setHoverId(id);
  };

  const onClick = () => {
    if (hoverId) {
      toggle(hoverId);
    }
  };

  const focusDot = (id: string) =>
    svgRef.current?.querySelector<SVGElement>(`[data-dot="${CSS.escape(id)}"]`)?.focus();

  const onDotKeyDown = (event: React.KeyboardEvent, id: string) => {
    const i = ordered.findIndex((s) => s.id === id);
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      toggle(id);
      return;
    }
    if (event.key === "Escape") {
      setHoverId(null);
      return;
    }
    const moves = {
      ArrowLeft: i - 1,
      ArrowDown: i - 1,
      ArrowRight: i + 1,
      ArrowUp: i + 1,
      Home: 0,
      End: ordered.length - 1,
    } satisfies Record<string, number>;
    if (!isKeyOf(event.key, moves)) {
      return;
    }
    const to = moves[event.key];
    event.preventDefault();
    focusDot(ordered[clamp(to, 0, ordered.length - 1)].id);
  };

  const onHandleKey = (axis: "x" | "y", event: React.KeyboardEvent) => {
    const big = event.shiftKey || event.key.startsWith("Page");
    const dir =
      event.key === "ArrowRight" || event.key === "ArrowUp" || event.key === "PageUp"
        ? 1
        : event.key === "ArrowLeft" ||
            event.key === "ArrowDown" ||
            event.key === "PageDown"
          ? -1
          : 0;
    if (!dir) {
      return;
    }
    event.preventDefault();
    if (axis === "x") {
      const v = clamp(zone.minPerWeek + dir * (big ? 2 : 0.5), x0 + 0.5, x1 - 0.5);
      setZone({ ...zone, minPerWeek: v });
    } else {
      const step = (big ? 5 : 1) / 100;
      const v = clamp(zone.maxOpenRate + dir * step, ylo * 1.5, yhi * 0.9);
      setZone({ ...zone, maxOpenRate: Math.round(v * 1000) / 1000 });
    }
  };

  const startDrag = (axis: "x" | "y", e: React.PointerEvent) => {
    e.stopPropagation();
    svgRef.current?.setPointerCapture(e.pointerId);
    setDragging(axis);
    setHoverId(null);
  };
  const endDrag = (e: React.PointerEvent) => {
    if (!dragging) {
      return;
    }
    svgRef.current?.releasePointerCapture(e.pointerId);
    setDragging(null);
  };

  const animateIn = intro && !reduce;

  // Tooltip: above the dot, flipped below near the top; slides with the dot so it stays inside.
  const tipGap = 30;
  const below = active ? active.cy - tipGap - 38 < 0 : false;
  const tipShift = active ? clamp(active.cx / width, 0.08, 0.92) : 0.5;

  return (
    <MotionConfig reducedMotion="user">
      <Shell className={cn("max-w-2xl", className)}>
        <ShellHeader
          icon={icon}
          title={title}
          subtitle={subtitle ?? `${labels.senders(senders.length)} · ${period}`}
          aside={
            ready ? (
              <StatusPill
                tone={zoneSenders.length ? "brand" : "neutral"}
                size="sm"
                className="font-mono tabular-nums"
              >
                <RollingNumber value={zoneSenders.length} />
                {labels.inZone}
              </StatusPill>
            ) : null
          }
        />

        <Panel className="p-4 @max-sm:p-3 @lg:p-5">
          <div className="mb-4 flex min-h-5 items-start gap-2 text-[0.8125rem]">
            <Sparkle
              weight="fill"
              aria-hidden="true"
              className={cn(
                "mt-0.5 size-4 shrink-0 transition-colors duration-200",
                ready ? "text-brand" : "text-muted-foreground",
              )}
            />
            <div aria-live="polite" className="relative min-w-0 flex-1">
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.p
                  key={ready ? "summary" : "analyzing"}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0, transition: enter }}
                  exit={{ opacity: 0, y: -6, transition: exit }}
                  className={cn("text-pretty", !ready && "text-muted-foreground")}
                >
                  {ready
                    ? summaryNode
                    : (analyzingText ?? labels.analyzing(senders.length))}
                </motion.p>
              </AnimatePresence>
            </div>
          </div>

          <div className="mb-2 flex items-baseline justify-between gap-3">
            <h4 className="text-[0.6875rem] font-medium tracking-[0.08em] uppercase rtl:tracking-normal">
              {chartTitle}
            </h4>
            <p className="shrink-0 font-mono text-[0.625rem] tracking-[0.06em] text-muted-foreground uppercase rtl:tracking-normal">
              {period}
            </p>
          </div>

          {/* The plot keeps left-to-right axes; the tooltip text follows the page direction. */}
          <div ref={boxRef} dir="ltr" className="relative w-full" style={{ height }}>
            <svg
              ref={svgRef}
              width={width}
              height={height}
              viewBox={`0 0 ${width} ${height}`}
              role="group"
              aria-label={labels.chart(chartTitle, senders.length)}
              aria-describedby={summaryId}
              onPointerMove={onPointerMove}
              onPointerDown={onPointerDown}
              onPointerUp={endDrag}
              onPointerCancel={endDrag}
              onPointerLeave={() => !dragging && setHoverId(null)}
              onClick={onClick}
              className={cn(
                "absolute inset-0 block touch-pan-y overflow-visible select-none",
                dragging === "x" && "cursor-ew-resize",
                dragging === "y" && "cursor-ns-resize",
                !dragging && hoverId && zoneIds.has(hoverId) && "cursor-pointer",
              )}
            >
              <defs>
                <pattern
                  id={hatchId}
                  width={5}
                  height={5}
                  patternUnits="userSpaceOnUse"
                  patternTransform="rotate(45)"
                >
                  <line
                    x1={0}
                    y1={0}
                    x2={0}
                    y2={5}
                    strokeWidth={1.5}
                    className="stroke-brand/35"
                  />
                </pattern>
                <clipPath id={clipId}>
                  <rect x={0} y={0} width={width} height={plotB} />
                </clipPath>
              </defs>

              {/* Y gridlines and labels. */}
              <g aria-hidden="true">
                {yTicks.map((t) => {
                  const y = n2(sy(t));
                  return (
                    <g key={t}>
                      <line
                        x1={plotL}
                        x2={plotR}
                        y1={y}
                        y2={y}
                        className="stroke-foreground/[0.07]"
                        strokeWidth={1}
                      />
                      <text
                        x={plotL - 8}
                        y={y}
                        style={{ textAnchor: "end", dominantBaseline: "central" }}

                        className="fill-muted-foreground font-mono text-[11px] tabular-nums"
                      >
                        {formatYTick(t)}
                      </text>
                    </g>
                  );
                })}
                {ticksX.map((t, i) => (
                  <text
                    key={t}
                    x={n2(sx(t))}
                    y={plotB + 15}
                    style={{
                      textAnchor:
                        i === 0 ? "start" : i === ticksX.length - 1 ? "end" : "middle",
                    }}
                    className="fill-muted-foreground font-mono text-[11px] uppercase tabular-nums"
                  >
                    {formatXTick(t, i, ticksX)}
                  </text>
                ))}
              </g>

              {/* Unsubscribe zone. */}
              <AnimatePresence>
                {ready && zw > 0 && zh > 0 && (
                  <motion.g
                    key="zone"
                    aria-hidden="true"
                    initial={animateIn ? { opacity: 0, scale: 0.96 } : false}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, transition: exit }}
                    transition={{ duration: 0.28, ease: EASE_OUT }}
                    onAnimationComplete={() => setStaggering(false)}
                    style={{ transformBox: "fill-box", transformOrigin: "100% 100%" }}
                    clipPath={`url(#${clipId})`}
                  >
                    <rect
                      x={zx + 0.75}
                      y={zy + 0.75}
                      width={Math.max(0, zw - 1.5)}
                      height={zh + 8}
                      rx={8}
                      className="fill-brand/[0.06]"
                    />
                    <rect
                      x={zx + 0.75}
                      y={zy + 0.75}
                      width={Math.max(0, zw - 1.5)}
                      height={zh + 8}
                      rx={8}
                      fill={`url(#${hatchId})`}
                      className="stroke-brand/70"
                      strokeWidth={1.25}
                      strokeDasharray="4 3"
                    />
                    {zw > 96 && zh > 22 && (
                      <text
                        x={plotR - 8}
                        y={zy + 14}
                        className="fill-brand font-mono text-[11px] font-medium tracking-[0.08em] uppercase rtl:tracking-normal"
                        style={{
                          textAnchor: "end",
                          stroke: "var(--surface-inset)",
                          strokeWidth: 3,
                          strokeLinejoin: "round",
                          paintOrder: "stroke",
                        }}
                      >
                        {zoneLabel}
                      </text>
                    )}
                  </motion.g>
                )}
              </AnimatePresence>

              {/* Baseline. */}
              <line
                aria-hidden="true"
                x1={plotL}
                x2={plotR}
                y1={plotB + 0.5}
                y2={plotB + 0.5}
                strokeWidth={1}
                className="stroke-foreground/25"
              />

              {/* Leader from the tooltip to the active dot. */}
              {active && (
                <line
                  aria-hidden="true"
                  x1={active.cx}
                  x2={active.cx}
                  y1={below ? active.cy + active.r + 6 : active.cy - active.r - 6}
                  y2={below ? active.cy + tipGap : active.cy - tipGap}
                  strokeWidth={1.25}
                  strokeLinecap="round"
                  strokeDasharray="0 3"
                  className="stroke-foreground/50"
                />
              )}

              {/* Dots: grey senders first, the zone on top. */}
              {[false, true].map((layer) =>
                dots
                  .filter((d) => zoneIds.has(d.s.id) === layer)
                  .map((d) => {
                    const id = d.s.id;
                    const z = layer;
                    const on = isSelected(id);
                    const zi = z ? zoneSenders.findIndex((s) => s.id === id) : 0;
                    const delay = staggering ? 0.12 + zi * 0.045 : 0;
                    return (
                      <motion.g
                        key={id}
                        data-dot={id}
                        role={z ? "checkbox" : "img"}
                        aria-checked={z ? on : undefined}
                        aria-label={describe(d.s)}
                        tabIndex={id === tabId ? 0 : -1}
                        initial={animateIn ? { opacity: 0, scale: 0.9 } : false}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{
                          duration: 0.22,
                          ease: EASE_OUT,
                          delay: animateIn ? Math.min(d.i * 0.014, 0.55) : 0,
                        }}
                        style={{ transformBox: "fill-box", transformOrigin: "center" }}
                        onFocus={() => {
                          setFocusId(id);
                          setHoverId(id);
                        }}
                        onBlur={() => setHoverId((h) => (h === id ? null : h))}
                        onKeyDown={(e) => onDotKeyDown(e, id)}
                        className="outline-none"
                      >
                        <circle
                          cx={d.cx}
                          cy={d.cy}
                          r={d.r}
                          className="fill-foreground/25 transition-opacity duration-200"
                          style={{
                            opacity: z ? 0 : 1,
                            transitionDelay: `${delay}s`,
                            transitionTimingFunction: CSS_EASE_OUT,
                          }}
                        />
                        <g
                          className="transition-opacity duration-200"
                          style={{
                            opacity: z ? (on ? 1 : 0.4) : 0,
                            transitionDelay: `${delay}s`,
                            transitionTimingFunction: CSS_EASE_OUT,
                          }}
                        >
                          {on && (
                            <circle
                              cx={d.cx}
                              cy={d.cy}
                              r={d.r + 2.25}
                              fill="none"
                              strokeWidth={2.5}
                              className="stroke-brand/30"
                            />
                          )}
                          <circle cx={d.cx} cy={d.cy} r={d.r} className="fill-brand" />
                        </g>
                      </motion.g>
                    );
                  }),
              )}

              {/* Ring on the active dot. */}
              {active && (
                <circle
                  aria-hidden="true"
                  cx={active.cx}
                  cy={active.cy}
                  r={active.r + 3.5}
                  fill="none"
                  strokeWidth={1.75}
                  pointerEvents="none"
                  className="stroke-foreground"
                />
              )}

              {/* Zone handles: drag, or focus and use the arrow keys. */}
              {ready && adjustable && zw > 0 && zh > 0 && (
                <g>
                  <Handle
                    axis="x"
                    x={zx}
                    y={zy + Math.min(zh, plotB - zy) / 2}
                    label={labels.minPerWeek}
                    value={zone.minPerWeek}
                    min={x0 + 0.5}
                    max={x1 - 0.5}
                    valueText={labels.minPerWeekValue(formatPerWeek(zone.minPerWeek))}
                    active={dragging === "x"}
                    onPointerDown={(e) => startDrag("x", e)}
                    onKeyDown={(e) => onHandleKey("x", e)}
                  />
                  <Handle
                    axis="y"
                    x={zx + zw / 2}
                    y={zy}
                    label={labels.maxOpenRate}
                    value={Math.round(zone.maxOpenRate * 1000) / 10}
                    min={Math.round(ylo * 150) / 1}
                    max={Math.round(yhi * 90)}
                    valueText={labels.maxOpenRateValue(formatOpenRate(zone.maxOpenRate))}
                    active={dragging === "y"}
                    onPointerDown={(e) => startDrag("y", e)}
                    onKeyDown={(e) => onHandleKey("y", e)}
                  />
                </g>
              )}
            </svg>

            <AnimatePresence>
              {active && (
                <motion.div
                  key="tip"
                  aria-hidden="true"
                  initial={{ opacity: 0, scale: 0.97 }}
                  animate={{
                    opacity: 1,
                    scale: 1,
                    transition: { duration: 0.15, ease: EASE_OUT },
                  }}
                  exit={{ opacity: 0, transition: { duration: 0.1, ease: EASE_OUT } }}
                  className="pointer-events-none absolute z-10 w-max max-w-[15rem] rounded-lg bg-surface-raised px-2.5 py-1.5 font-mono text-[0.625rem] leading-[1.45] tracking-[0.04em] uppercase tabular-nums rtl:tracking-normal rtl:[direction:rtl]"
                  style={{
                    left: active.cx,
                    top: below ? active.cy + tipGap : active.cy - tipGap,
                    translate: `${-tipShift * 100}% ${below ? "0" : "-100%"}`,
                    transformOrigin: `${tipShift * 100}% ${below ? "0%" : "100%"}`,
                  }}
                >
                  <p className="truncate text-foreground">{active.s.name}</p>
                  <p className="text-muted-foreground">
                    {formatPerWeek(active.s.perWeek)} ·{" "}
                    {formatOpenRate(active.s.openRate)} {labels.open}
                  </p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <p id={summaryId} className="sr-only">
            {labels.zone(
              zoneSenders.length,
              num(zone.minPerWeek),
              formatOpenRate(zone.maxOpenRate),
            )}
            {zoneSenders.map(describe).join(" ")}
          </p>
        </Panel>

        <AnimatePresence initial={false}>
          {ready && (
            <motion.div
              key="confirm"
              initial={animateIn ? { height: 0, opacity: 0 } : false}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0, transition: exit }}
              transition={{ duration: 0.3, ease: EASE_OUT }}
              className="overflow-hidden"
            >
              {list && zoneSenders.length > 0 && (
                <Panel className="mt-1.5 p-1.5">
                  <ul aria-label={labels.list(zoneLabel)}>
                    {[...zoneSenders]
                      .sort((a, b) => b.perWeek - a.perWeek || a.openRate - b.openRate)
                      .map((s) => {
                        const on = isSelected(s.id);
                        const hot = activeId === s.id;
                        return (
                          <li key={s.id}>
                            <label
                              onPointerEnter={() => {
                                setHoverId(s.id);
                              }}
                              onPointerLeave={() =>
                                setHoverId((h) => (h === s.id ? null : h))
                              }
                              className={cn(
                                "flex h-9 cursor-pointer items-center gap-3 rounded-xl px-2.5 text-[0.8125rem] transition-colors duration-150 has-focus-visible:bg-tint",
                                hot && "bg-tint-soft",
                              )}
                            >
                              <input
                                type="checkbox"
                                checked={on}
                                onChange={() => toggle(s.id)}
                                onFocus={() => setHoverId(s.id)}
                                onBlur={() => setHoverId((h) => (h === s.id ? null : h))}
                                className="peer sr-only"
                              />
                              <span
                                aria-hidden="true"
                                className={cn(
                                  "flex size-4 shrink-0 items-center justify-center rounded-[5px] transition-colors duration-150",
                                  on
                                    ? "bg-brand text-brand-foreground"
                                    : "bg-tint-strong",
                                )}
                              >
                                <Check
                                  weight="bold"
                                  className={cn(
                                    "size-2.5 transition-[opacity,scale] duration-150",
                                    on ? "scale-100 opacity-100" : "scale-75 opacity-0",
                                  )}
                                  style={{ transitionTimingFunction: CSS_EASE_OUT }}
                                />
                              </span>
                              <span
                                className={cn(
                                  "min-w-0 flex-1 truncate transition-colors duration-150",
                                  on ? "text-foreground" : "text-muted-foreground",
                                )}
                              >
                                {s.name}
                              </span>
                              <span className="w-[4.5rem] shrink-0 text-end font-mono text-xs text-muted-foreground tabular-nums @max-[24rem]:w-14">
                                {formatPerWeek(s.perWeek)}
                              </span>
                              <span className="w-[4.25rem] shrink-0 text-end font-mono text-xs text-muted-foreground tabular-nums @max-[24rem]:w-9">
                                {formatOpenRate(s.openRate)}
                                <span className="@max-[24rem]:hidden">
                                  {" "}
                                  {labels.open}
                                </span>
                              </span>
                            </label>
                          </li>
                        );
                      })}
                  </ul>
                </Panel>
              )}

              {(onUnsubscribe || onKeep || onDigest) && (
                <div className="flex flex-wrap items-center justify-end gap-2 ps-1 pe-1 pt-2 pb-0.5">
                  {onKeep && (
                    <Button variant="quiet" onClick={onKeep} className="@max-sm:px-3">
                      {labels.keepAll}
                    </Button>
                  )}
                  {onDigest && (
                    <Button
                      variant="secondary"
                      disabled={!selected.length}
                      onClick={() => onDigest(selected)}
                    >
                      {labels.digest}
                    </Button>
                  )}
                  {onUnsubscribe && (
                    <Button
                      variant="primary"
                      icon={Broom}
                      disabled={!selected.length}
                      onClick={() => onUnsubscribe(selected)}
                      aria-label={labels.unsubscribeLabel(selected.length)}
                      className="@max-sm:w-full"
                    >
                      {labels.unsubscribe(
                        selected.length,
                        <RollingNumber
                          value={selected.length}
                          className="tabular-nums"
                        />,
                      )}
                    </Button>
                  )}
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </Shell>
    </MotionConfig>
  );
}

function Handle({
  axis,
  x,
  y,
  label,
  value,
  min,
  max,
  valueText,
  active,
  onPointerDown,
  onKeyDown,
}: {
  axis: "x" | "y";
  x: number;
  y: number;
  label: string;
  value: number;
  min: number;
  max: number;
  valueText: string;
  active: boolean;
  onPointerDown: (e: React.PointerEvent) => void;
  onKeyDown: (e: React.KeyboardEvent) => void;
}) {
  const vertical = axis === "x";
  const w = vertical ? 4 : 16;
  const h = vertical ? 16 : 4;
  return (
    <g
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-orientation={vertical ? "horizontal" : "vertical"}
      aria-valuenow={value}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuetext={valueText}
      onPointerDown={onPointerDown}
      onKeyDown={onKeyDown}
      onClick={(e) => e.stopPropagation()}
      className={cn(
        "group outline-none",
        vertical ? "cursor-ew-resize" : "cursor-ns-resize",
      )}
    >
      <rect
        x={x - (vertical ? 10 : 18)}
        y={y - (vertical ? 18 : 10)}
        width={vertical ? 20 : 36}
        height={vertical ? 36 : 20}
        rx={10}
        className={cn(
          "fill-brand/0 transition-[fill] duration-150 group-hover:fill-brand/10 group-focus-visible:fill-brand/20",
          active && "fill-brand/20",
        )}
      />
      <rect
        x={x - w / 2}
        y={y - h / 2}
        width={w}
        height={h}
        rx={2}
        className="fill-brand"
      />
    </g>
  );
}
