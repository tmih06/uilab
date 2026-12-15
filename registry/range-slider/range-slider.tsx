// uilab (https://uilab.tmih06.com) · MIT License
// Copyright (c) 2026 TUFFUI contributors
// Copyright (c) 2026 tmih06
"use client";

import { useLabels } from "@/components/ui/i18n";
import {
  Slider as UiSlider,
  SliderControl,
  SliderIndicator,
  SliderThumb,
  SliderTrack,
} from "@ui-sdk/react/slider";
import { useId, useState } from "react";
import { CSS_EASE_OUT } from "@/lib/motion-tokens";
import { cn } from "@/lib/utils";

const STRIPES =
  "repeating-linear-gradient(-45deg, rgb(255 255 255 / 0.16) 0 3px, transparent 3px 7px)";
const EASE = CSS_EASE_OUT;

export type SliderMark = { value: number; label?: string };

type Value = number | [number, number];

export type SliderLabels = {
  /** Screen-reader names of the two thumbs in a range. */
  minimum: string;
  maximum: string;
};

const defaultLabels: SliderLabels = { minimum: "Minimum", maximum: "Maximum" };

export type SliderProps<V extends Value> = {
  /** A number for one thumb, a `[low, high]` pair for a range. */
  value?: V;
  defaultValue: V;
  onValueChange?: (value: V) => void;
  /** Fires once when a drag or key press ends. */
  onValueCommit?: (value: V) => void;
  min?: number;
  max?: number;
  step?: number;
  marks?: Array<SliderMark>;
  /** Diagonal stripes on the filled part of the track. */
  striped?: boolean;
  /** Accessible name; also shown above the track. */
  label: string;
  /** Formats the bubble and aria-valuetext, e.g. `(v) => v.toFixed(1)`. */
  format?: (value: number) => string;
  disabled?: boolean;
  /** UI strings, for translating. */
  labels?: Partial<SliderLabels>;
  className?: string;
};

/** One or two thumbs on a track. The thumb is the same silver knob as the Switch. */
export function Slider<V extends Value>({
  value,
  defaultValue,
  onValueChange,
  onValueCommit,
  min = 0,
  max = 100,
  step = 1,
  marks,
  striped,
  label,
  format = String,
  disabled,
  labels: labelOverrides,
  className,
}: SliderProps<V>) {
  const labels = useLabels("range-slider", defaultLabels, labelOverrides);
  const labelId = useId();
  const [inner, setInner] = useState(defaultValue);
  const current = value ?? inner;
  const range = Array.isArray(current);
  const values: Array<number> = range ? [...current] : [current];
  const pct = (v: number) => ((v - min) / (max - min)) * 100;

  const isShapedLikeValue = (candidate: Value): candidate is V =>
    Array.isArray(candidate) === range;
  const castValue = (next: number | Array<number>): V => {
    const numbers = Array.isArray(next) ? next : [next];
    const candidate: Value = range
      ? [numbers[0] ?? min, numbers[1] ?? max]
      : (numbers[0] ?? min);
    return isShapedLikeValue(candidate) ? candidate : current;
  };

  return (
    <div className={cn("w-full", disabled && "opacity-40", className)}>
      <div className="mb-2 flex items-baseline justify-between px-1 text-[0.8125rem]">
        <span id={labelId} className="font-medium">
          {label}
        </span>
        <span className="text-muted-foreground tabular-nums">
          {values.map(format).join(" – ")}
        </span>
      </div>
      <UiSlider
        value={value}
        defaultValue={value === undefined ? defaultValue : undefined}
        onValueChange={(next) => {
          const cast = castValue(next);
          if (value === undefined) {
            setInner(cast);
          }
          onValueChange?.(cast);
        }}
        onValueCommit={(next) => onValueCommit?.(castValue(next))}
        min={min}
        max={max}
        step={step}
        disabled={disabled}
        format={format}
        aria-labelledby={labelId}
        className="group/slider relative flex h-7 w-full touch-none items-center select-none"
      >
        <SliderControl className="relative flex h-full w-full items-center">
          <SliderTrack className="relative h-1.5 w-full overflow-visible rounded-full bg-tint">
            <SliderIndicator
              className={cn(
                "h-1.5 rounded-full bg-brand transition-[left,right,width] duration-150 group-data-dragging/slider:transition-none motion-reduce:transition-none",
              )}
              style={{
                backgroundImage: striped ? STRIPES : undefined,
                transitionTimingFunction: EASE,
              }}
            />
            {values.map((v, i) => (
              <SliderThumb
                key={range ? (i === 0 ? labels.minimum : labels.maximum) : label}
                index={i}
                aria-label={range ? (i === 0 ? labels.minimum : labels.maximum) : label}
                className={cn(
                  "group size-5 rounded-full bg-[linear-gradient(180deg,#ffffff,#e2e2e2)] shadow-[0_2px_3px_rgba(0,0,0,0.18)] transition-[scale] duration-150 outline-none has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring data-dragging:scale-110 dark:bg-[linear-gradient(180deg,#a8a8a8,#7a7a7a)]",
                )}
                style={{ transitionTimingFunction: EASE }}
              >
                {(state) => (
                  <span
                    aria-hidden="true"
                    className={cn(
                      "pointer-events-none absolute bottom-full left-1/2 mb-2 origin-bottom -translate-x-1/2 rounded-lg bg-surface-raised px-2 py-0.5 text-xs font-medium whitespace-nowrap tabular-nums transition-[opacity,scale] duration-150",
                      "scale-95 opacity-0 group-has-focus-visible:scale-100 group-has-focus-visible:opacity-100 group-data-dragging:scale-100 group-data-dragging:opacity-100",
                    )}
                    style={{ transitionTimingFunction: EASE }}
                  >
                    {format(state.thumbValue ?? v)}
                  </span>
                )}
              </SliderThumb>
            ))}
          </SliderTrack>
        </SliderControl>
      </UiSlider>
      {marks && (
        <div className="relative mt-1 h-4 text-[0.6875rem] text-muted-foreground">
          {marks.map((m) => (
            <span
              key={m.value}
              // Edge labels hug the track ends instead of hanging past them.
              className={cn(
                "absolute tabular-nums",
                m.value <= min
                  ? ""
                  : m.value >= max
                    ? "-translate-x-full rtl:translate-x-full"
                    : "-translate-x-1/2 rtl:translate-x-1/2",
              )}
              style={{ insetInlineStart: `${pct(m.value)}%` }}
            >
              {m.label ?? format(m.value)}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
