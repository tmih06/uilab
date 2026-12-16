// uilab (https://uilab.tmih06.com) · MIT License
// Copyright (c) 2026 TUFFUI contributors
// Copyright (c) 2026 tmih06
"use client";

import { useLabels } from "@/components/ui/i18n";
import { Keyboard } from "@phosphor-icons/react";
import { isKeyOf } from "@/lib/component-utils";
import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/action-button";
import { KeyCombo } from "@/components/ui/key-hint";
import { Panel, Shell, ShellHeader } from "@/components/ui/surface";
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
};

const defaultLabels: KeystrokeTrackerLabels = {
  title: "Keystrokes",
  subtitle: "Recent keyboard input",
  empty: "Press any key",
  captureArea: "Keyboard input capture area",
  clear: "Clear",
  listening: "Listening while this page is open",
  focusToType: "Focus the pad and type",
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
  if (keystrokes.length === 0) {
    return <>{empty}</>;
  }
  return (
    <span
      dir="ltr"
      className={cn("inline-flex flex-wrap items-center gap-1.5", className)}
    >
      {keystrokes.map((stroke) => (
        <span
          key={stroke.id}
          className="transition-opacity duration-100 ease-ui-out starting:opacity-0"
        >
          <KeyCombo keys={stroke.keys} size={size} />
        </span>
      ))}
    </span>
  );
}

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
      if (disabled) {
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
    [controlled, disabled, keystrokes, limit, onKey, onValueChange],
  );

  useEffect(() => {
    if (capture !== "window" || disabled) {
      return;
    }
    window.addEventListener("keydown", record);
    return () => window.removeEventListener("keydown", record);
  }, [capture, disabled, record]);

  const clear = () => {
    const next: ReadonlyArray<Keystroke> = [];
    if (!controlled) {
      setInner(next);
    }
    onValueChange?.(next);
  };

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
          onKeyDown={(event) => record(event.nativeEvent)}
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
