// uilab (https://uilab.tmih06.com) · MIT License
// Copyright (c) 2026 TUFFUI contributors
// Copyright (c) 2026 tmih06
"use client";

import { useLabels, useLocale } from "@/components/ui/i18n";
import { Gauge } from "@phosphor-icons/react";
import { useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";
import {
  Skeleton,
  SkeletonGroup,
  SkeletonScaffold,
} from "@/components/ui/loading-skeleton";
import { TextMorph } from "@/components/ui/text-morph";
import { Panel, Shell, ShellHeader } from "@/components/ui/surface";
import { round } from "@/lib/component-utils";
import { CSS_EASE_OUT } from "@/lib/motion-tokens";
import { cn } from "@/lib/utils";

export type TickGaugeProps = {
  /** Current value, 0–1. Pass null while it loads. */
  value: number | null;
  /** Force the skeleton while refetching, even when a stale value is available. */
  loading?: boolean;
  title: string;
  subtitle?: string;
  /** Goal, 0–1. Ticks between the value and the goal show the shortfall. */
  target?: number;
  /** Label under the right end, e.g. "SLO 99%". */
  targetLabel?: string;
  /** Line under the big number, e.g. "412 of 5,980 failed". */
  caption?: string | null;
  /** Formats the big number. Defaults to one decimal percent. */
  format?: (value: number) => string;
  /** BCP 47 locale for the default percent format. */
  locale?: string;
  /** Number of ticks on the arc. */
  ticks?: number;
  /** Header aside, e.g. a status pill. */
  aside?: React.ReactNode;
  /** Your own UI strings, for translating. */
  labels?: Partial<TickGaugeLabels>;
  className?: string;
};

export type TickGaugeLabels = {
  /** Screen-reader announcement while the gauge is loading. */
  loading: string;
  /** Screen-reader text for the target, e.g. "target SLO 99%". */
  target: (label: string) => string;
};

const defaultLabels: TickGaugeLabels = {
  loading: "Loading gauge",
  target: (label) => `target ${label}`,
};

// The arc spans 220°, opening at the bottom.
const SWEEP = 220;
const CX = 120;
const CY = 112;
const OUTER = 96;
const INNER = 78;

/** Angle in degrees for a 0..1 position along the arc. */
const angle = (t: number) => -SWEEP / 2 + SWEEP * t;

const polar = (deg: number, r: number) => {
  const a = ((deg - 90) * Math.PI) / 180;
  // Rounded so server and client trig agree and hydration matches.
  return [round(CX + r * Math.cos(a)), round(CY + r * Math.sin(a))] as const;
};

/**
 * A meter drawn as ticks around an arc. Filled ticks are the value; when a
 * target is set, the ticks between the value and the target turn red, so the
 * gap reads at a glance.
 */
export function TickGauge({ value, loading = false, ...props }: TickGaugeProps) {
  const scaffoldLabels = useLabels("tick-gauge", defaultLabels, props.labels);
  if (loading || value === null) {
    if (value !== null) {
      return (
        <SkeletonScaffold label={scaffoldLabels.loading}>
          <TickGaugeLoaded {...props} value={value} />
        </SkeletonScaffold>
      );
    }
    return <TickGaugeSkeleton {...props} value={value} />;
  }
  return <TickGaugeLoaded {...props} value={value} />;
}

function TickGaugeLoaded({
  value,
  title,
  subtitle,
  target,
  targetLabel,
  caption,
  locale: localeProp,
  format: formatProp,
  ticks = 44,
  aside,
  labels: labelOverrides,
  className,
}: Omit<TickGaugeProps, "value" | "loading"> & { value: number }) {
  const locale = useLocale(localeProp);
  const format =
    formatProp ??
    ((v: number) =>
      new Intl.NumberFormat(locale, {
        style: "percent",
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
      }).format(v));
  const labels = useLabels("tick-gauge", defaultLabels, labelOverrides);
  const reduce = useReducedMotion();
  // Ticks fill in order on mount; later changes recolor them in place.
  const [shown, setShown] = useState(reduce ? value : 0);
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setShown(value));
    return () => cancelAnimationFrame(id);
  }, [value]);
  useEffect(() => {
    const id = setTimeout(() => setMounted(true), reduce ? 0 : ticks * 12 + 240);
    return () => clearTimeout(id);
  }, [reduce, ticks]);

  const v = Math.min(Math.max(shown, 0), 1);
  const goal = target === undefined ? undefined : Math.min(Math.max(target, 0), 1);

  return (
    <Shell className={cn("max-w-sm", className)}>
      <ShellHeader icon={Gauge} title={title} subtitle={subtitle} aside={aside} />
      <Panel className="px-4 pt-5 pb-4">
        <div
          role="meter"
          aria-label={title}
          aria-valuemin={0}
          aria-valuemax={1}
          aria-valuenow={value}
          aria-valuetext={`${format(value)}${caption ? `, ${caption}` : ""}${targetLabel ? `, ${labels.target(targetLabel)}` : ""}`}
          className="relative mx-auto w-full max-w-72"
        >
          {/* The arc runs clockwise from zero in every language, like a dial. */}
          <svg
            viewBox="0 0 240 196"
            className="block w-full overflow-visible"
            aria-hidden="true"
          >
            {Array.from({ length: ticks }, (_, i) => {
              const t = i / (ticks - 1);
              const [x1, y1] = polar(angle(t), INNER);
              const [x2, y2] = polar(angle(t), OUTER);
              const filled = t <= v + 1e-9;
              const short = !filled && goal !== undefined && t <= goal + 1e-9 && mounted;
              return (
                <line
                  key={i}
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  strokeWidth={3.5}
                  strokeLinecap="round"
                  className={cn(
                    filled
                      ? "stroke-brand"
                      : short
                        ? "stroke-negative"
                        : "stroke-foreground/10",
                  )}
                  style={{
                    transition: reduce ? undefined : `stroke 240ms ${CSS_EASE_OUT}`,
                    transitionDelay: reduce || mounted ? undefined : `${i * 12}ms`,
                  }}
                />
              );
            })}

            {goal !== undefined &&
              (() => {
                const [x1, y1] = polar(angle(goal), INNER - 8);
                const [x2, y2] = polar(angle(goal), OUTER + 6);
                return (
                  <line
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    strokeWidth={1.5}
                    strokeDasharray="2 3"
                    className="stroke-foreground"
                  />
                );
              })()}

            <text
              x={polar(angle(0), OUTER)[0]}
              y={polar(angle(0), OUTER)[1] + 22}
              style={{ fontSize: 11, textAnchor: "middle" }}

              className="fill-muted-foreground"
            >
              {format(0).replace(/[.,٫]0+(?=\D*$)/, "")}
            </text>
            {targetLabel && (
              <text
                x={polar(angle(1), OUTER)[0]}
                y={polar(angle(1), OUTER)[1] + 22}
                style={{ fontSize: 11, textAnchor: "middle" }}

                className="fill-muted-foreground"
              >
                {targetLabel}
              </text>
            )}
          </svg>

          {/* Centered on the arc's pivot, not on the box. */}
          <div
            className="absolute inset-x-0 flex -translate-y-1/2 flex-col items-center text-center"
            style={{ top: `${((CY - 14) / 196) * 100}%` }}
          >
            <TextMorph
              value={format(value)}
              className="text-3xl font-medium tracking-tight"
            />
            {caption && <p className="mt-1 text-xs text-muted-foreground">{caption}</p>}
          </div>
        </div>
      </Panel>
    </Shell>
  );
}

function TickGaugeSkeleton({
  title,
  subtitle,
  target,
  targetLabel,
  caption,
  locale: localeProp,
  format: formatProp,
  ticks = 44,
  aside,
  labels: labelOverrides,
  className,
}: Omit<TickGaugeProps, "loading">) {
  const locale = useLocale(localeProp);
  const format =
    formatProp ??
    ((v: number) =>
      new Intl.NumberFormat(locale, {
        style: "percent",
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
      }).format(v));
  const labels = useLabels("tick-gauge", defaultLabels, labelOverrides);
  const goal = target === undefined ? undefined : Math.min(Math.max(target, 0), 1);

  return (
    <Shell className={cn("max-w-sm", className)}>
      <ShellHeader
        icon={Gauge}
        title={title}
        subtitle={subtitle}
        aside={
          aside !== undefined ? <Skeleton className="h-6 w-20 rounded-full" /> : undefined
        }
      />
      <SkeletonGroup label={labels.loading}>
        <Panel aria-hidden="true" className="px-4 pt-5 pb-4">
          <div className="relative mx-auto w-full max-w-72">
            <svg
              direction="ltr"
              viewBox="0 0 240 196"
              className="block w-full animate-pulse overflow-visible motion-reduce:animate-none"
            >
              {Array.from({ length: ticks }, (_, i) => {
                const t = ticks === 1 ? 0 : i / (ticks - 1);
                const [x1, y1] = polar(angle(t), INNER);
                const [x2, y2] = polar(angle(t), OUTER);
                return (
                  <line
                    key={i}
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    strokeWidth={3.5}
                    strokeLinecap="round"
                    className="stroke-foreground/12"
                  />
                );
              })}

              {goal !== undefined &&
                (() => {
                  const [x1, y1] = polar(angle(goal), INNER - 8);
                  const [x2, y2] = polar(angle(goal), OUTER + 6);
                  return (
                    <line
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      strokeWidth={1.5}
                      strokeDasharray="2 3"
                      className="stroke-foreground/35"
                    />
                  );
                })()}

              <text
                x={polar(angle(0), OUTER)[0]}
                y={polar(angle(0), OUTER)[1] + 22}
                style={{ fontSize: 11, textAnchor: "middle" }}

                className="fill-muted-foreground"
              >
                {format(0).replace(/[.,٫]0+(?=\D*$)/, "")}
              </text>
              {targetLabel && (
                <text
                  x={polar(angle(1), OUTER)[0]}
                  y={polar(angle(1), OUTER)[1] + 22}
                  style={{ fontSize: 11, textAnchor: "middle" }}

                  className="fill-muted-foreground"
                >
                  {targetLabel}
                </text>
              )}
            </svg>

            <div
              className="absolute inset-x-0 flex -translate-y-1/2 flex-col items-center text-center"
              style={{ top: `${((CY - 14) / 196) * 100}%` }}
            >
              <Skeleton className="h-8 w-24" />
              {caption !== undefined && <Skeleton className="mt-2 h-3 w-32" />}
            </div>
          </div>
        </Panel>
      </SkeletonGroup>
    </Shell>
  );
}
