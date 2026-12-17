// uilab (https://uilab.tmih06.com) · MIT License
// Copyright (c) 2026 TUFFUI contributors
// Copyright (c) 2026 tmih06
"use client";

import { useLabels } from "@/components/ui/i18n";
import { Keyboard } from "@phosphor-icons/react";
import { MotionConfig, motion, useReducedMotion } from "motion/react";
import { isKeyOf } from "@/lib/component-utils";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/action-button";
import { KeyCombo } from "@/components/ui/key-hint";
import {
  Skeleton,
  SkeletonGroup,
  SkeletonLine,
  SkeletonScaffold,
} from "@/components/ui/loading-skeleton";
import { Panel, Shell, ShellHeader } from "@/components/ui/surface";
import { CSS_EASE_IN_OUT, EASE_IN_OUT, enter, exit, spring } from "@/lib/motion-tokens";
import { textSize, tint } from "@/lib/recipes";
import { cn } from "@/lib/utils";

/** One observed key press, stored as combo notation (`ctrl+shift+k`). */
export type Keystroke = {
  id: string;
  keys: string;
  /** The primary `KeyboardEvent.key`. */
  key: string;
  code: string;
  repeat: boolean;
  at: number;
};

export type KeystrokeTrackerLabels = {
  title: string;
  subtitle: string;
  empty: string;
  captureArea: string;
  clear: string;
  listening: string;
  focusToType: string;
  /** Screen-reader announcement while the tracker is loading. */
  loading: string;
};

const defaultLabels: KeystrokeTrackerLabels = {
  title: "Keystrokes",
  subtitle: "Recent keyboard input",
  empty: "Press any key",
  captureArea: "Keyboard input capture area",
  clear: "Clear",
  listening: "Listening while this page is open",
  focusToType: "Focus the pad and type",
  loading: "Loading keystroke tracker",
};

const keyNames = {
  " ": "space",
  Spacebar: "space",
  ArrowUp: "up",
  ArrowDown: "down",
  ArrowLeft: "left",
  ArrowRight: "right",
  Escape: "escape",
  Esc: "escape",
  Enter: "enter",
  Return: "enter",
  Backspace: "backspace",
  Tab: "tab",
  Shift: "shift",
  Control: "ctrl",
  Alt: "alt",
  Option: "alt",
  Meta: "cmd",
} satisfies Record<string, string>;

/** Normalizes `KeyboardEvent.key` to the combo names `KeyCombo` understands. */
export function normalizeKey(key: string) {
  return isKeyOf(key, keyNames) ? keyNames[key] : key.toLowerCase();
}

/** Builds combo notation from a keyboard event, without duplicating its modifier key. */
export function comboFromKeyboardEvent(event: KeyboardEvent) {
  const primary = normalizeKey(event.key);
  const parts: Array<string> = [];
  if (event.ctrlKey && primary !== "ctrl") {
    parts.push("ctrl");
  }
  if (event.metaKey && primary !== "cmd") {
    parts.push("cmd");
  }
  if (event.altKey && primary !== "alt") {
    parts.push("alt");
  }
  if (event.shiftKey && primary !== "shift") {
    parts.push("shift");
  }
  parts.push(primary);
  return parts.join("+");
}

/** Presentational trail of recent keys; `KeystrokeTracker` owns the listening. */
export function KeystrokeTrail({
  keystrokes,
  empty,
  size = "md",
  className,
}: {
  keystrokes: ReadonlyArray<Keystroke>;
  empty?: React.ReactNode;
  size?: "sm" | "md";
  className?: string;
}) {
  const reduce = useReducedMotion();
  const trackRef = useRef<HTMLSpanElement>(null);
  const [widths, setWidths] = useState<Readonly<Record<string, number>>>({});
  const [previous, setPrevious] = useState(keystrokes);
  const [wasReduced, setWasReduced] = useState(reduce);
  const [exiting, setExiting] = useState<
    ReadonlyArray<{ stroke: Keystroke; width: number }>
  >([]);
  const trackX = -exiting.reduce((sum, item) => sum + item.width, 0);

  if (reduce !== wasReduced) {
    setWasReduced(reduce);
    setExiting([]);
  }

  if (previous !== keystrokes) {
    setPrevious(keystrokes);
    if (keystrokes.length === 0 || reduce) {
      setExiting([]);
    } else {
      const current = new Set(keystrokes.map((stroke) => stroke.id));
      const removed = previous.filter((stroke) => !current.has(stroke.id));
      if (removed.length > 0) {
        const units = removed.map((stroke) => ({
          stroke,
          width: widths[stroke.id] ?? (size === "sm" ? 26 : 30),
        }));
        const removedIds = new Set(units.map((item) => item.stroke.id));
        setExiting([
          ...exiting.filter((item) => !removedIds.has(item.stroke.id)),
          ...units,
        ]);
      }
    }
  }

  useEffect(() => {
    if (exiting.length === 0) {
      return;
    }
    const settle = window.setTimeout(() => {
      setWidths((current) => {
        const next = { ...current };
        for (const item of exiting) {
          delete next[item.stroke.id];
        }
        return next;
      });
      setExiting([]);
    }, 340);
    return () => window.clearTimeout(settle);
  }, [exiting]);

  if (keystrokes.length === 0) {
    return <>{empty}</>;
  }

  const visible = reduce
    ? keystrokes.map((stroke) => ({ stroke, exiting: false }))
    : [
        ...exiting.map((item) => ({ stroke: item.stroke, exiting: true })),
        ...keystrokes.map((stroke) => ({ stroke, exiting: false })),
      ];

  return (
    <MotionConfig reducedMotion="user">
      <span
        ref={trackRef}
        dir="ltr"
        style={{
          transform: `translate3d(${reduce ? 0 : trackX}px, 0, 0)`,
          transitionProperty: "transform",
          transitionDuration: reduce || trackX === 0 ? "0ms" : "300ms",
          transitionTimingFunction: CSS_EASE_IN_OUT,
        }}
        className={cn("inline-flex flex-wrap items-center gap-1.5", className)}
      >
        {visible.map(({ stroke, exiting: isExiting }) => (
          <span
            key={stroke.id}
            ref={(item) => {
              if (!item) {
                return;
              }
              const gap = trackRef.current
                ? Number.parseFloat(getComputedStyle(trackRef.current).columnGap) || 0
                : 6;
              const width = item.offsetWidth + gap;
              setWidths((current) =>
                current[stroke.id] === width
                  ? current
                  : { ...current, [stroke.id]: width },
              );
            }}
            className="inline-flex"
          >
            <motion.span
              initial={reduce ? { opacity: 0 } : { opacity: 0, x: 30, scale: 0.94 }}
              animate={
                reduce
                  ? { opacity: isExiting ? 0 : 1, transition: enter }
                  : isExiting
                    ? {
                        opacity: 0,
                        x: 0,
                        scale: 0.94,
                        transition: {
                          opacity: { ...exit, ease: EASE_IN_OUT },
                          scale: exit,
                          x: spring,
                        },
                      }
                    : {
                        opacity: 1,
                        x: 0,
                        scale: 1,
                        transition: { opacity: enter, scale: enter, x: spring },
                      }
              }
              className="inline-flex"
            >
              <KeyCombo keys={stroke.keys} size={size} />
            </motion.span>
          </span>
        ))}
      </span>
    </MotionConfig>
  );
}

export type KeystrokeTrackerSkeletonOptions = {
  /** Number of key placeholders before the real cardinality is known. */
  count?: number;
};

export type KeystrokeTrackerProps = {
  /** Controlled keystroke history. */
  value?: ReadonlyArray<Keystroke>;
  defaultValue?: ReadonlyArray<Keystroke>;
  onValueChange?: (keystrokes: ReadonlyArray<Keystroke>) => void;
  /** Called for every key before it is added to the visible history. */
  onKey?: (keystroke: Keystroke, event: KeyboardEvent) => void;
  /** `self` listens while the pad has focus; `window` listens anywhere on the page. */
  capture?: "self" | "window";
  /** How many recent keys remain visible. */
  maxKeys?: number;
  /** Shows loading placeholders; stale keys keep their footprint while refetching. */
  loading?: boolean;
  /** Shape hints for the loading state. */
  skeleton?: KeystrokeTrackerSkeletonOptions;
  disabled?: boolean;
  labels?: Partial<KeystrokeTrackerLabels>;
  className?: string;
};

let nextKeystrokeId = 0;

/** Tracks keyboard input and shows the recent keys as platform-correct key chips. */
export function KeystrokeTracker({
  value,
  defaultValue,
  onValueChange,
  onKey,
  capture = "self",
  maxKeys = 8,
  loading = false,
  skeleton,
  disabled = false,
  labels: labelOverrides,
  className,
}: KeystrokeTrackerProps) {
  const labels = useLabels("keystroke-tracker", defaultLabels, labelOverrides);
  const controlled = value !== undefined;
  const [inner, setInner] = useState<ReadonlyArray<Keystroke>>(defaultValue ?? []);
  const keystrokes = controlled ? value : inner;
  const limit = Math.max(1, Math.floor(maxKeys));

  const record = useCallback(
    (event: KeyboardEvent) => {
      if (disabled || loading) {
        return;
      }
      const stroke: Keystroke = {
        id: `keystroke-${++nextKeystrokeId}`,
        keys: comboFromKeyboardEvent(event),
        key: event.key,
        code: event.code,
        repeat: event.repeat,
        at: event.timeStamp,
      };
      onKey?.(stroke, event);
      const next = [...keystrokes, stroke].slice(-limit);
      if (!controlled) {
        setInner(next);
      }
      onValueChange?.(next);
    },
    [controlled, disabled, keystrokes, limit, loading, onKey, onValueChange],
  );

  useEffect(() => {
    if (capture !== "window" || disabled || loading) {
      return;
    }
    window.addEventListener("keydown", record);
    return () => window.removeEventListener("keydown", record);
  }, [capture, disabled, loading, record]);

  const clear = () => {
    const next: ReadonlyArray<Keystroke> = [];
    if (!controlled) {
      setInner(next);
    }
    onValueChange?.(next);
  };

  const frame = (
    <KeystrokeTrackerFrame
      keystrokes={keystrokes}
      capture={capture}
      disabled={disabled}
      labels={labels}
      clear={clear}
      onPadKeyDown={(event) => record(event.nativeEvent)}
      className={className}
    />
  );

  if (loading) {
    if (keystrokes.length > 0) {
      return <SkeletonScaffold label={labels.loading}>{frame}</SkeletonScaffold>;
    }
    return (
      <KeystrokeTrackerSkeleton
        labels={labels}
        skeleton={skeleton}
        maxKeys={limit}
        className={className}
      />
    );
  }

  return frame;
}

function KeystrokeTrackerFrame({
  keystrokes,
  capture,
  disabled,
  labels,
  clear,
  onPadKeyDown,
  className,
}: {
  keystrokes: ReadonlyArray<Keystroke>;
  capture: "self" | "window";
  disabled: boolean;
  labels: KeystrokeTrackerLabels;
  clear: () => void;
  onPadKeyDown: (event: React.KeyboardEvent<HTMLDivElement>) => void;
  className?: string;
}) {
  return (
    <Shell className={cn("max-w-md", className)}>
      <ShellHeader
        icon={Keyboard}
        title={labels.title}
        subtitle={labels.subtitle}
        aside={
          keystrokes.length > 0 ? (
            <Button size="xs" variant="quiet" onClick={clear} disabled={disabled}>
              {labels.clear}
            </Button>
          ) : undefined
        }
      />
      <Panel className="p-2">
        <div
          data-keystroke-capture=""
          tabIndex={capture === "self" && !disabled ? 0 : undefined}
          role="group"
          aria-label={labels.captureArea}
          aria-disabled={disabled || undefined}
          onKeyDown={onPadKeyDown}
          className={cn(
            "rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
            disabled && "opacity-50",
          )}
        >
          <div
            className={cn(
              "flex min-h-24 flex-wrap content-center items-center gap-1.5 rounded-xl p-3",
              tint.inset,
            )}
          >
            <KeystrokeTrail
              keystrokes={keystrokes}
              empty={
                <span className="flex w-full items-center justify-center gap-2 py-4 text-muted-foreground">
                  <Keyboard weight="fill" className="size-4" aria-hidden="true" />
                  <span className={textSize.body}>{labels.empty}</span>
                </span>
              }
            />
          </div>
          <p className={cn("px-1 pt-2 text-muted-foreground", textSize.meta)}>
            {capture === "window" ? labels.listening : labels.focusToType}
          </p>
        </div>
      </Panel>
    </Shell>
  );
}

const skeletonKeyWidths = ["w-7", "w-11", "w-8", "w-12", "w-9", "w-7"];

function KeystrokeTrackerSkeleton({
  labels,
  skeleton,
  maxKeys,
  className,
}: {
  labels: KeystrokeTrackerLabels;
  skeleton?: KeystrokeTrackerSkeletonOptions;
  maxKeys: number;
  className?: string;
}) {
  const count = Math.max(1, Math.min(maxKeys, skeleton?.count ?? Math.min(5, maxKeys)));

  return (
    <Shell className={cn("max-w-md", className)}>
      <ShellHeader
        icon={Keyboard}
        title={
          <span className="flex h-6 items-center">
            <SkeletonLine className="h-4 w-24" />
          </span>
        }
        subtitle={
          <span className="flex h-[1.125rem] items-center">
            <SkeletonLine className="h-3 w-32" />
          </span>
        }
      />
      <SkeletonGroup label={labels.loading}>
        <Panel className="p-2">
          <div
            className={cn(
              "flex min-h-24 flex-wrap content-center items-center gap-1.5 rounded-xl p-3",
              tint.inset,
            )}
          >
            {Array.from({ length: count }, (_, i) => (
              <Skeleton
                key={i}
                className={cn(
                  "h-6 rounded-lg",
                  skeletonKeyWidths[i % skeletonKeyWidths.length],
                )}
              />
            ))}
          </div>
          <div className="px-1 pt-2">
            <span className="flex h-4 items-center">
              <Skeleton className="h-2.5 w-28" />
            </span>
          </div>
        </Panel>
      </SkeletonGroup>
    </Shell>
  );
}
