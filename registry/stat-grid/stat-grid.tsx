// uilab (https://uilab.tmih06.com) · MIT License
// Copyright (c) 2026 TUFFUI contributors
// Copyright (c) 2026 tmih06
"use client";

import { useLabels, useLocale } from "@/components/ui/i18n";
import { ArrowDownRight, ArrowUpRight, Minus } from "@phosphor-icons/react";
import { MotionConfig, motion } from "motion/react";
import { useId } from "react";
import { ProgressBar } from "@/components/ui/progress-bar";
import { TextMorph } from "@/components/ui/text-morph";
import { StatusPill } from "@/components/ui/status-pill";
import {
  Skeleton,
  SkeletonGroup,
  SkeletonScaffold,
} from "@/components/ui/loading-skeleton";
import { Panel, Shell, ShellHeader } from "@/components/ui/surface";
import { EASE_IN_OUT, EASE_OUT } from "@/lib/motion-tokens";
import { cn } from "@/lib/utils";

export type Stat = {
  id: string;
  label: string;
  /** Preformatted value, e.g. "$48.2k" or "1,204". Rolls when it changes. */
  value: string;
  /** Change vs. the previous period, in percent. */
  delta?: number;
  /** Whether a rise is good (revenue) or bad (latency, churn). */
  higherIsBetter?: boolean;
  /** Recent values, oldest first, for the sparkline. */
  trend?: Array<number>;
  /** Progress toward a target, 0–1, with its label (e.g. "Goal $60k"). */
  goal?: { ratio: number; label: string };
  hint?: string;
};

export type StatGridSkeletonOptions = {
  /** Number of KPI placeholders before the real cardinality is known. */
  count?: number;
};

export type StatGridProps = {
  /** Pass null while the metrics are loading. */
  data: Array<Stat> | null;
  /** Force the skeleton while refetching, even when stale data is available. */
  loading?: boolean;
  /** Shape hints for the loading state. */
  skeleton?: StatGridSkeletonOptions;
  title?: string;
  subtitle?: string;
  /** Show sparklines when stats carry a trend. */
  sparklines?: boolean;
  onSelect?: (stat: Stat) => void;
  /** BCP 47 locale for percentages, e.g. `he-IL`. */
  locale?: string;
  /** Screen-reader strings, for translating. */
  labels?: Partial<StatGridLabels>;
  className?: string;
};

export type StatGridLabels = {
  /** Screen-reader announcement while the grid is loading. */
  loading: string;
  /** Read after a delta under 0.05%. */
  flat: string;
  better: string;
  worse: string;
  goalProgress: (percent: number, goal: string) => string;
};

const defaultLabels: StatGridLabels = {
  loading: "Loading statistics",
  flat: "flat",
  better: ", better",
  worse: ", worse",
  goalProgress: (percent, goal) => `${percent}% of ${goal}`,
};

export function StatGrid({ data, loading = false, skeleton, ...props }: StatGridProps) {
  const labels = useLabels("stat-grid", defaultLabels, props.labels);
  if (loading || data === null) {
    if (data !== null) {
      return (
        <SkeletonScaffold label={labels.loading}>
          <StatGridLoaded {...props} data={data} />
        </SkeletonScaffold>
      );
    }
    return <StatGridSkeleton {...props} data={data} skeleton={skeleton} />;
  }
  return <StatGridLoaded {...props} data={data} />;
}

function StatGridLoaded({
  data,
  title,
  subtitle,
  sparklines = true,
  onSelect,
  locale: localeProp,
  labels: labelOverrides,
  className,
}: Omit<StatGridProps, "data" | "loading" | "skeleton"> & { data: Array<Stat> }) {
  const locale = useLocale(localeProp);
  const labels = useLabels("stat-grid", defaultLabels, labelOverrides);
  return (
    <MotionConfig reducedMotion="user">
      <Shell className={cn("max-w-2xl", className)}>
        {title && <ShellHeader title={title} subtitle={subtitle} />}
        <div
          className={cn(
            "grid gap-1.5",
            data.length > 2
              ? "grid-cols-1 @xs:grid-cols-2"
              : "grid-cols-1 @md:grid-cols-2",
          )}
        >
          {data.map((stat, i) => (
            <StatCard
              key={stat.id}
              stat={stat}
              index={i}
              sparkline={sparklines}
              onSelect={onSelect}
              labels={labels}
              locale={locale}
            />
          ))}
        </div>
      </Shell>
    </MotionConfig>
  );
}

function StatGridSkeleton({
  data,
  title,
  subtitle,
  sparklines = true,
  skeleton,
  labels: labelOverrides,
  className,
}: Omit<StatGridProps, "loading">) {
  const labels = useLabels("stat-grid", defaultLabels, labelOverrides);
  const count = skeleton?.count ?? data?.length ?? 4;

  return (
    <Shell className={cn("max-w-2xl", className)}>
      {title && <ShellHeader title={title} subtitle={subtitle} />}
      <SkeletonGroup
        label={labels.loading}
        className={cn(
          "grid gap-1.5",
          count > 2 ? "grid-cols-1 @xs:grid-cols-2" : "grid-cols-1 @md:grid-cols-2",
        )}
      >
        {Array.from({ length: count }, (_, i) => (
          <Panel key={i} className="flex h-full flex-col gap-2 p-4">
            <Skeleton className="h-3.5 w-28" />
            <div className="flex items-end justify-between gap-3">
              <Skeleton className="h-7 w-20" />
              {sparklines && <Skeleton className="h-7 w-[4.5rem] rounded-md" />}
            </div>
            <div className="flex items-center gap-2">
              <Skeleton className="h-5 w-16 rounded-full" />
              <Skeleton className="h-3 w-20" />
            </div>
            {!sparklines && (
              <div className="mt-1 flex flex-col gap-1.5">
                <Skeleton className="h-2 w-full rounded-full" />
                <div className="flex justify-between">
                  <Skeleton className="h-3 w-20" />
                  <Skeleton className="h-3 w-8" />
                </div>
              </div>
            )}
          </Panel>
        ))}
      </SkeletonGroup>
    </Shell>
  );
}

function StatCard({
  stat,
  index,
  sparkline,
  onSelect,
  labels,
  locale,
}: {
  stat: Stat;
  index: number;
  sparkline: boolean;
  onSelect?: (stat: Stat) => void;
  labels: StatGridLabels;
  locale: string;
}) {
  const percent = (ratio: number, digits: number, signed = false) =>
    new Intl.NumberFormat(locale, {
      style: "percent",
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
      signDisplay: signed ? "exceptZero" : "auto",
    }).format(ratio);
  const { delta, higherIsBetter = true } = stat;
  const flat = delta === undefined || Math.abs(delta) < 0.05;
  const good = !flat && delta > 0 === higherIsBetter;
  const DeltaIcon = flat ? Minus : delta > 0 ? ArrowUpRight : ArrowDownRight;
  const Root = onSelect ? motion.button : motion.div;

  return (
    <Root
      type={onSelect ? "button" : undefined}
      onClick={onSelect ? () => onSelect(stat) : undefined}
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, ease: EASE_OUT, delay: index * 0.05 }}
      className={cn(
        "text-start",
        onSelect &&
          "rounded-2xl transition-[scale] duration-150 ease-out active:scale-[0.98]",
      )}
    >
      <Panel className="flex h-full flex-col gap-2 p-4">
        <p className="text-[0.8125rem] text-muted-foreground">{stat.label}</p>
        <div className="flex items-end justify-between gap-3">
          <TextMorph
            value={stat.value}
            className="text-[1.625rem] leading-none font-medium tracking-tight rtl:tracking-normal"
          />
          {sparkline && stat.trend && stat.trend.length > 1 && (
            <Sparkline
              values={stat.trend}
              tone={flat ? "neutral" : good ? "positive" : "negative"}
            />
          )}
        </div>
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          {delta !== undefined && (
            <StatusPill
              size="sm"
              tone={flat ? "neutral" : good ? "positive" : "negative"}
              icon={DeltaIcon}
              iconWeight="bold"
            >
              <TextMorph value={percent(delta / 100, 1, true)} />
              <span className="sr-only">
                {flat ? labels.flat : good ? labels.better : labels.worse}
              </span>
            </StatusPill>
          )}
          {stat.hint && <span className="truncate">{stat.hint}</span>}
        </div>
        {stat.goal && (
          <div className="mt-1 flex flex-col gap-1.5">
            <ProgressBar
              value={stat.goal.ratio}
              max={1}
              size="sm"
              striped
              tone={stat.goal.ratio >= 1 ? "positive" : "brand"}
              label={`${stat.label}: ${stat.goal.label}`}
              valueText={labels.goalProgress(
                Math.round(stat.goal.ratio * 100),
                stat.goal.label,
              )}
            />
            <p className="flex justify-between text-xs text-muted-foreground">
              <span>{stat.goal.label}</span>
              <span dir="ltr" className="tabular-nums">
                {percent(stat.goal.ratio, 0)}
              </span>
            </p>
          </div>
        )}
      </Panel>
    </Root>
  );
}

const toneColor = {
  positive: "var(--positive)",
  negative: "var(--negative)",
  neutral: "var(--muted-foreground)",
};

/** Tiny trend line; the last point is marked so "now" is easy to find. */
function Sparkline({
  values,
  tone,
}: {
  values: Array<number>;
  tone: keyof typeof toneColor;
}) {
  const id = useId().replaceAll(":", "");
  const w = 72;
  const h = 28;
  const min = Math.min(...values);
  const span = Math.max(...values) - min || 1;
  const pts = values.map(
    (v, i) =>
      [
        (i / (values.length - 1)) * (w - 4) + 2,
        h - 3 - ((v - min) / span) * (h - 6),
      ] as const,
  );
  const d = pts
    .map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`)
    .join("");
  const lastPoint = pts.at(-1);
  if (!lastPoint) {
    return null;
  }
  const [lx, ly] = lastPoint;
  const color = toneColor[tone];

  return (
    // SVG coordinates don't mirror, so time runs left to right in any language.
    <svg width={w} height={h} aria-hidden="true" className="shrink-0 overflow-visible">
      <defs>
        <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" style={{ stopColor: color, stopOpacity: 0.22 }} />
          <stop offset="1" style={{ stopColor: color, stopOpacity: 0 }} />
        </linearGradient>
      </defs>
      <motion.path
        animate={{ d: `${d}L${lx},${h}L${pts[0][0]},${h}Z` }}
        transition={{ duration: 0.4, ease: EASE_IN_OUT }}
        fill={`url(#${id})`}
      />
      <motion.path
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1, d }}
        transition={{
          pathLength: { duration: 0.7, ease: EASE_OUT },
          d: { duration: 0.4, ease: EASE_IN_OUT },
        }}
        fill="none"
        stroke={color}
        strokeWidth={1.75}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <motion.circle
        animate={{ cx: lx, cy: ly }}
        transition={{ duration: 0.4, ease: EASE_IN_OUT }}
        r={2.5}
        fill={color}
      />
    </svg>
  );
}
