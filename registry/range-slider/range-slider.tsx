// TUFFER-UI (https://ui.tmih06.com) · MIT License
// Copyright (c) 2026 TUFFUI contributors
// Copyright (c) 2026 tmih06
"use client";

import { useId, useRef, useState } from "react";
import { cn } from "@/lib/utils";

const STRIPES =
  "repeating-linear-gradient(-45deg, rgb(255 255 255 / 0.16) 0 3px, transparent 3px 7px)";
const EASE = "cubic-bezier(0.23, 1, 0.32, 1)";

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

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Narrow an arbitrary string to a key the dictionary actually has. */
function isKeyOf<T extends object>(
  key: string,
  dict: T,
): key is Extract<keyof T, string> {
  return Object.hasOwn(dict, key);
}

/** One or two thumbs on a track. The thumb is the same silver knob as the Switch. */
export function Slider<V extends Value>({
  value: valueProp,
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
  const labels = { ...defaultLabels, ...labelOverrides };
  const [inner, setInner] = useState<V>(defaultValue);
  const value = valueProp ?? inner;
  const range = Array.isArray(value);
  const values: Array<number> = range ? [...value] : [value];
  const track = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState<number | null>(null);
  const [dragging, setDragging] = useState(false);
  const labelId = useId();

  const pct = (v: number) => ((v - min) / (max - min)) * 100;
  const snap = (v: number) => {
    const snapped = Math.round((v - min) / step) * step + min;
    return clamp(Number(snapped.toFixed(6)), min, max);
  };

  // Rebuilt values keep the shape of the current one: a pair for a range, a single
  // number otherwise. The type parameter is erased at runtime, so validate that
  // invariant against the value already in hand before trusting the rebuild.
  const isShapedLikeValue = (candidate: Value): candidate is V =>
    Array.isArray(candidate) === Array.isArray(value);

  const emit = (next: Array<number>, commit = false) => {
    const candidate: Value = range ? [next[0], next[1]] : next[0];
    if (!isShapedLikeValue(candidate)) {
      return;
    }
    if (valueProp === undefined) {
      setInner(candidate);
    }
    onValueChange?.(candidate);
    if (commit) {
      onValueCommit?.(candidate);
    }
  };

  const setThumb = (i: number, v: number, commit = false) => {
    const next = [...values];
    // Range thumbs can't cross each other.
    next[i] = range
      ? i === 0
        ? Math.min(snap(v), values[1])
        : Math.max(snap(v), values[0])
      : snap(v);
    if (next[i] !== values[i] || commit) {
      emit(next, commit);
    }
  };

  // Under dir="rtl" the track runs right to left: min sits at the right end.
  const isRtl = () =>
    !!track.current && getComputedStyle(track.current).direction === "rtl";

  const fromPointer = (el: HTMLDivElement, clientX: number) => {
    const rect = el.getBoundingClientRect();
    const along = isRtl() ? rect.right - clientX : clientX - rect.left;
    return min + clamp(along / rect.width, 0, 1) * (max - min);
  };

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled || e.button !== 0) {
      return;
    }
    const v = fromPointer(e.currentTarget, e.clientX);
    // Grab the nearer thumb in a range.
    const i = range ? (Math.abs(v - values[0]) <= Math.abs(v - values[1]) ? 0 : 1) : 0;
    setActive(i);
    setDragging(true);
    setThumb(i, v);
    e.currentTarget.setPointerCapture(e.pointerId);
    e.currentTarget.querySelectorAll<HTMLElement>("[role=slider]")[i]?.focus();
  };

  const onKeyDown = (i: number) => (e: React.KeyboardEvent) => {
    const big = Math.max(step, (max - min) / 10);
    const right = isRtl() ? -step : step;
    const moves = {
      ArrowRight: values[i] + right,
      ArrowUp: values[i] + step,
      ArrowLeft: values[i] - right,
      ArrowDown: values[i] - step,
      PageUp: values[i] + big,
      PageDown: values[i] - big,
      Home: min,
      End: max,
    } satisfies Record<string, number>;
    if (!isKeyOf(e.key, moves)) {
      return;
    }
    e.preventDefault();
    setThumb(i, moves[e.key], true);
  };

  const lo = range ? pct(values[0]) : 0;
  const hi = pct(range ? values[1] : values[0]);
  // Pointer moves follow the finger exactly; clicks and keys glide a little.
  const glide = dragging ? "none" : `left 150ms ${EASE}, right 150ms ${EASE}`;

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
      <div
        ref={track}
        onPointerDown={onPointerDown}
        onPointerMove={(e) =>
          dragging &&
          active !== null &&
          setThumb(active, fromPointer(e.currentTarget, e.clientX))
        }
        onPointerUp={() => {
          if (dragging && active !== null) {
            setThumb(active, values[active], true);
          }
          setDragging(false);
        }}
        className={cn(
          "relative flex h-7 touch-none items-center select-none",
          disabled ? "pointer-events-none" : "cursor-pointer",
        )}
      >
        <div className="absolute inset-x-0 h-1.5 rounded-full bg-foreground/[0.08]" />
        <div
          className="absolute h-1.5 rounded-full bg-brand"
          style={{
            insetInlineStart: `${lo}%`,
            insetInlineEnd: `${100 - hi}%`,
            backgroundImage: striped ? STRIPES : undefined,
            transition: glide,
          }}
        />
        {values.map((v, i) => (
          <div
            key={i}
            role="slider"
            tabIndex={disabled ? -1 : 0}
            aria-labelledby={labelId}
            aria-label={range ? (i === 0 ? labels.minimum : labels.maximum) : undefined}
            aria-valuemin={range && i === 1 ? values[0] : min}
            aria-valuemax={range && i === 0 ? values[1] : max}
            aria-valuenow={v}
            aria-valuetext={format(v)}
            aria-disabled={disabled || undefined}
            onKeyDown={onKeyDown(i)}
            onFocus={() => setActive(i)}
            onBlur={() => !dragging && setActive(null)}
            className="group absolute top-1/2 -translate-x-1/2 -translate-y-1/2 outline-none rtl:translate-x-1/2"
            style={{
              insetInlineStart: `${pct(v)}%`,
              transition: dragging ? "none" : `left 150ms ${EASE}, right 150ms ${EASE}`,
            }}
          >
            <span
              className={cn(
                "block size-5 rounded-full bg-[linear-gradient(180deg,#ffffff,#e2e2e2)] shadow-[0_2px_3px_rgba(0,0,0,0.18)] transition-[scale] duration-150 group-focus-visible:outline-2 group-focus-visible:outline-offset-2 group-focus-visible:outline-ring",
                active === i && dragging && "scale-110",
              )}
              style={{ transitionTimingFunction: EASE }}
            />
            <span
              aria-hidden="true"
              className={cn(
                "pointer-events-none absolute bottom-full left-1/2 mb-2 origin-bottom -translate-x-1/2 rounded-lg bg-surface-raised px-2 py-0.5 text-xs font-medium whitespace-nowrap tabular-nums transition-[opacity,scale] duration-150",
                active === i ? "scale-100 opacity-100" : "scale-95 opacity-0",
              )}
              style={{ transitionTimingFunction: EASE }}
            >
              {format(v)}
            </span>
          </div>
        ))}
      </div>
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
