// uilab (https://uilab.tmih06.com) · MIT License
// Copyright (c) 2026 TUFFUI contributors
// Copyright (c) 2026 tmih06
"use client";

import { useLabels } from "@/components/ui/i18n";
import { MotionConfig, motion, useReducedMotion } from "motion/react";
import { isKeyOf } from "@/lib/component-utils";
import { useCallback, useEffect, useRef, useState } from "react";
import { KeyCombo } from "@/components/ui/key-hint";
import {
  Skeleton,
  SkeletonGroup,
  SkeletonScaffold,
} from "@/components/ui/loading-skeleton";
import { CSS_EASE_IN_OUT, enter, exit } from "@/lib/motion-tokens";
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
  /** Screen-reader announcement while the tracker is loading. */
  loading: string;
};

const defaultLabels: KeystrokeTrackerLabels = {
  loading: "Loading keystroke tracker",
};

const modifierNames = {
  ctrl: true,
  cmd: true,
  alt: true,
  shift: true,
} as const;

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
    }, 250);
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
          transitionDuration: reduce || trackX === 0 ? "0ms" : "200ms",
          transitionTimingFunction: CSS_EASE_IN_OUT,
        }}
        className={cn(
          "inline-flex flex-wrap items-center gap-1.5 [&_kbd]:bg-black/70 [&_kbd]:text-white",
          className,
        )}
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
              initial={reduce ? { opacity: 0 } : { opacity: 0, y: 6, scale: 0.92 }}
              animate={
                reduce
                  ? { opacity: isExiting ? 0 : 1, transition: enter }
                  : isExiting
                    ? { opacity: 0, y: 4, scale: 0.94, transition: exit }
                    : { opacity: 1, y: 0, scale: 1, transition: enter }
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

const positions = {
  inline: "",
  "bottom-start": "fixed bottom-4 start-4 z-50",
  "bottom-center": "fixed bottom-4 left-1/2 z-50 -translate-x-1/2",
  "bottom-end": "fixed bottom-4 end-4 z-50",
} as const;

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
  /** How many recent keys remain visible. */
  maxKeys?: number;
  /** Whether the overlay pins itself to the viewport or participates in normal layout. */
  position?: keyof typeof positions;
  /** Shows loading placeholders; stale keys keep their footprint while refetching. */
  loading?: boolean;
  /** Shape hints for the loading state. */
  skeleton?: KeystrokeTrackerSkeletonOptions;
  disabled?: boolean;
  labels?: Partial<KeystrokeTrackerLabels>;
  /** Extra classes for the transparent overlay. */
  className?: string;
};

let nextKeystrokeId = 0;

/**
 * Observes keyboard input anywhere in the window and shows only the recent keys.
 * It is observational: key events are never intercepted or prevented.
 */
export function KeystrokeTracker({
  value,
  defaultValue,
  onValueChange,
  onKey,
  maxKeys = 4,
  position = "bottom-end",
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
      const primary = normalizeKey(event.key);
      // Modifier presses are folded into the next chord; on their own they only
      // add noise to a tutorial overlay.
      if (isKeyOf(primary, modifierNames)) {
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
    if (disabled || loading) {
      return;
    }
    window.addEventListener("keydown", record);
    return () => window.removeEventListener("keydown", record);
  }, [disabled, loading, record]);

  const overlay = (
    <span
      data-keystroke-overlay=""
      data-position={position}
      dir="ltr"
      className={cn(
        "pointer-events-none inline-flex max-w-full items-center select-none",
        positions[position],
        disabled && "opacity-50",
        className,
      )}
    >
      <KeystrokeTrail keystrokes={keystrokes} />
    </span>
  );

  if (loading) {
    if (keystrokes.length > 0) {
      return <SkeletonScaffold label={labels.loading}>{overlay}</SkeletonScaffold>;
    }
    return (
      <KeystrokeTrackerSkeleton
        label={labels.loading}
        skeleton={skeleton}
        maxKeys={limit}
        position={position}
        className={className}
      />
    );
  }

  return overlay;
}

const skeletonKeyWidths = ["w-7", "w-11", "w-8", "w-12"];

function KeystrokeTrackerSkeleton({
  label,
  skeleton,
  maxKeys,
  position,
  className,
}: {
  label: string;
  skeleton?: KeystrokeTrackerSkeletonOptions;
  maxKeys: number;
  position: keyof typeof positions;
  className?: string;
}) {
  const count = Math.max(1, Math.min(maxKeys, skeleton?.count ?? Math.min(3, maxKeys)));

  return (
    <SkeletonGroup
      label={label}
      data-keystroke-overlay=""
      data-position={position}
      dir="ltr"
      className={cn(
        "pointer-events-none inline-flex max-w-full items-center gap-1.5 select-none",
        positions[position],
        className,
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
    </SkeletonGroup>
  );
}
