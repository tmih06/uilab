// uilab (https://uilab.tmih06.com) · MIT License
// Copyright (c) 2026 TUFFUI contributors
// Copyright (c) 2026 tmih06
"use client";

import { useLabels } from "@/components/ui/i18n";
import { MotionConfig, motion, useReducedMotion } from "motion/react";
import { isKeyOf } from "@/lib/component-utils";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { KeyCombo } from "@/components/ui/key-hint";
import {
  Skeleton,
  SkeletonGroup,
  SkeletonScaffold,
} from "@/components/ui/loading-skeleton";
import { enter, exit } from "@/lib/motion-tokens";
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

const keyPop = { type: "spring", duration: 0.36, bounce: 0.6 } as const;
const maxExitingKeys = 2;
const exitCleanupMs = 180;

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
  const [exiting, setExiting] = useState<ReadonlyArray<Keystroke>>([]);
  const previousKeystrokesRef = useRef(keystrokes);

  useLayoutEffect(() => {
    const previous = previousKeystrokesRef.current;
    previousKeystrokesRef.current = keystrokes;
    if (previous === keystrokes) {
      return;
    }
    const activeIds = new Set(keystrokes.map((stroke) => stroke.id));
    const removed = previous.filter((stroke) => !activeIds.has(stroke.id));
    if (removed.length === 0) {
      return;
    }
    setExiting((current) => {
      const currentIds = new Set(current.map((stroke) => stroke.id));
      const retained = current.filter((stroke) => !activeIds.has(stroke.id));
      const additions = removed.filter((stroke) => !currentIds.has(stroke.id));
      return [...retained, ...additions].slice(-maxExitingKeys);
    });
  }, [keystrokes]);

  const finishExiting = useCallback((id: string) => {
    setExiting((current) => {
      if (!current.some((stroke) => stroke.id === id)) {
        return current;
      }
      return current.filter((stroke) => stroke.id !== id);
    });
  }, []);

  if (keystrokes.length === 0) {
    return <>{empty}</>;
  }

  return (
    <MotionConfig reducedMotion="user">
      <span
        dir="ltr"
        className={cn(
          "relative inline-flex flex-wrap items-center gap-1.5 [&_kbd]:bg-black/70 [&_kbd]:text-white",
          className,
        )}
      >
        {exiting.map((stroke) => (
          <ExitingKey
            key={stroke.id}
            stroke={stroke}
            size={size}
            reduce={reduce}
            onDone={finishExiting}
          />
        ))}
        {keystrokes.map((stroke) => (
          <motion.span
            key={stroke.id}
            data-keystroke-chip=""
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.75 }}
            animate={
              reduce
                ? { opacity: 1, transition: enter }
                : { opacity: 1, y: 0, scale: 1, transition: keyPop }
            }
            className="relative z-10 inline-flex"
          >
            <KeyCombo keys={stroke.keys} size={size} />
          </motion.span>
        ))}
      </span>
    </MotionConfig>
  );
}

function ExitingKey({
  stroke,
  size,
  reduce,
  onDone,
}: {
  stroke: Keystroke;
  size: "sm" | "md";
  reduce: boolean | null;
  onDone: (id: string) => void;
}) {
  useEffect(() => {
    const timer = setTimeout(() => onDone(stroke.id), exitCleanupMs);
    return () => clearTimeout(timer);
  }, [onDone, stroke.id]);

  return (
    <motion.span
      data-keystroke-chip=""
      data-exiting-key=""
      initial={reduce ? { opacity: 0.9 } : { opacity: 0.9, y: -3, scale: 0.97 }}
      animate={
        reduce
          ? { opacity: 0, transition: exit }
          : { opacity: 0, y: -16, scale: 0.88, transition: exit }
      }
      className="absolute start-0 top-0 z-0 inline-flex"
    >
      <KeyCombo keys={stroke.keys} size={size} />
    </motion.span>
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
  const innerRef = useRef(inner);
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
      const current = controlled ? (value ?? []) : innerRef.current;
      const next = [...current, stroke].slice(-limit);
      if (!controlled) {
        // Keydowns can arrive faster than React commits during quick typing.
        // Keep the uncontrolled history outside the render closure so no key is dropped.
        innerRef.current = next;
        setInner(next);
      }
      onValueChange?.(next);
    },
    [controlled, disabled, limit, loading, onKey, onValueChange, value],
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
