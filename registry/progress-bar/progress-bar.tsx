// uilab (https://uilab.tmih06.com) · MIT License
// Copyright (c) 2026 TUFFUI contributors
// Copyright (c) 2026 tmih06
"use client";

import { useLocale } from "@/components/ui/i18n";
import {
  Meter as UiMeter,
  MeterIndicator,
  MeterLabel,
  MeterTrack,
} from "@ui-sdk/react/meter";
import {
  Progress as UiProgress,
  ProgressIndicator,
  ProgressLabel,
  ProgressTrack,
} from "@ui-sdk/react/progress";
import { cn } from "@/lib/utils";

export type BarTone = "brand" | "positive" | "negative" | "warning" | "neutral";

const fills: Record<BarTone, string> = {
  brand: "bg-brand",
  positive: "bg-positive",
  negative: "bg-negative",
  warning: "bg-warning",
  neutral: "bg-foreground/40",
};

const heights = { sm: "h-1.5", md: "h-2", lg: "h-3" } as const;

const STRIPES =
  "repeating-linear-gradient(-45deg, rgb(255 255 255 / 0.16) 0 3px, transparent 3px 7px)";

export type ProgressBarProps = Omit<React.ComponentProps<"div">, "role"> & {
  value: number;
  max?: number;
  tone?: BarTone;
  /** Any CSS color for the fill; overrides `tone`, e.g. a per-series chart color. */
  color?: string;
  size?: keyof typeof heights;
  /** Diagonal stripes on the fill. */
  striped?: boolean;
  /** `progress` for work toward done, `meter` for a level like quota or budget. */
  kind?: "progress" | "meter";
  /** Accessible name. */
  label: string;
  /** Spoken value, e.g. "3,280 of 4,000 requests left". Defaults to a percentage. */
  valueText?: string;
  /** BCP 47 locale for the default spoken percentage. */
  locale?: string;
};

/** Horizontal bar whose range, value semantics and locale-aware announcement come from ui-sdk. */
export function ProgressBar({
  value,
  max = 100,
  tone = "brand",
  color,
  size = "md",
  striped = false,
  kind = "progress",
  label,
  valueText,
  locale: localeProp,
  className,
  ...props
}: ProgressBarProps) {
  const locale = useLocale(localeProp);
  const Root = kind === "meter" ? UiMeter : UiProgress;
  const Track = kind === "meter" ? MeterTrack : ProgressTrack;
  const Label = kind === "meter" ? MeterLabel : ProgressLabel;
  const Indicator = kind === "meter" ? MeterIndicator : ProgressIndicator;

  return (
    <Root
      value={value}
      max={max}
      locale={locale}
      getValueLabel={valueText ? () => valueText : undefined}
      className={cn("w-full", className)}
      {...props}
    >
      <Label className="sr-only">{label}</Label>
      <Track
        className={cn(
          "relative w-full overflow-hidden rounded-full bg-foreground/[0.07]",
          heights[size],
        )}
      >
        <Indicator
          className={cn(
            "h-full rounded-full transition-[width] duration-500 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none",
            !color && fills[tone],
          )}
          style={{
            backgroundColor: color,
            backgroundImage: striped ? STRIPES : undefined,
          }}
        />
      </Track>
    </Root>
  );
}

export type BarSegment = {
  id: string;
  value: number;
  label: string;
  /** Any CSS color. */
  color: string;
};

export type SegmentedBarProps = Omit<React.ComponentProps<"div">, "role"> & {
  segments: Array<BarSegment>;
  max: number;
  size?: keyof typeof heights;
  striped?: boolean;
  label: string;
  valueText?: string;
  /** BCP 47 locale for the spoken and hover values. */
  locale?: string;
};

/** Stacked segments with small gaps, e.g. context or budget split by source. */
export function SegmentedBar({
  segments,
  max,
  size = "md",
  striped = false,
  label,
  valueText,
  locale: localeProp,
  className,
  ...props
}: SegmentedBarProps) {
  const locale = useLocale(localeProp);
  const total = segments.reduce((n, s) => n + s.value, 0);
  return (
    <UiMeter
      value={total}
      max={max}
      locale={locale}
      getValueLabel={valueText ? () => valueText : undefined}
      className={cn("w-full", className)}
      {...props}
    >
      <MeterLabel className="sr-only">{label}</MeterLabel>
      <div className={cn("flex w-full gap-1", heights[size])}>
        {segments.map((s) => (
          <span
            key={s.id}
            title={`${s.label} · ${s.value.toLocaleString(locale)}`}
            className="h-full min-w-1.5 shrink-0 rounded-full transition-[width] duration-500 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none"
            style={{
              width: `${(s.value / max) * 100}%`,
              backgroundColor: s.color,
              backgroundImage: striped ? STRIPES : undefined,
            }}
          />
        ))}
        <span className="h-full min-w-0 flex-1 rounded-full bg-foreground/[0.07]" />
      </div>
    </UiMeter>
  );
}
