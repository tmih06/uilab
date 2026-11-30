// uilab (https://uilab.tmih06.com) · MIT License
// Copyright (c) 2026 TUFFUI contributors
// Copyright (c) 2026 tmih06
"use client";

import { useLabels } from "@/components/ui/i18n";
import { useSyncExternalStore } from "react";
import { cn } from "@/lib/utils";

const sizes = {
  sm: "h-5 min-w-5 px-1 text-[0.6875rem] rounded-md",
  md: "h-6 min-w-6 px-1.5 text-xs rounded-lg",
} as const;

export type KbdProps = React.ComponentProps<"kbd"> & { size?: keyof typeof sizes };

/** One key as a small raised chip. */
export function Kbd({ size = "sm", className, ...props }: KbdProps) {
  return (
    <kbd
      className={cn(
        "inline-flex shrink-0 items-center justify-center bg-foreground/[0.08] font-sans font-medium text-muted-foreground tabular-nums",
        sizes[size],
        className,
      )}
      {...props}
    />
  );
}

// Platform is read after mount: the server and first client render assume
// "other", so the markup always matches and Mac users see ⌘ a frame later.
const subscribe = () => () => {};
const isMac = () => /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);

/** True where the modifier key is ⌘, once mounted; false during prerender. */
export function useIsMac() {
  return useSyncExternalStore(subscribe, isMac, () => false);
}

/** Narrow an arbitrary string to a key the dictionary actually has. */
function isKeyOf<T extends object>(
  key: string,
  dict: T,
): key is Extract<keyof T, string> {
  return Object.hasOwn(dict, key);
}

const mac = {
  mod: "⌘",
  cmd: "⌘",
  ctrl: "⌃",
  alt: "⌥",
  option: "⌥",
  shift: "⇧",
} satisfies Record<string, string>;
const other = {
  mod: "Ctrl",
  cmd: "Ctrl",
  ctrl: "Ctrl",
  alt: "Alt",
  option: "Alt",
  shift: "Shift",
} satisfies Record<string, string>;
const common = {
  enter: "↵",
  return: "↵",
  esc: "Esc",
  escape: "Esc",
  up: "↑",
  down: "↓",
  left: "←",
  right: "→",
  tab: "Tab",
  space: "Space",
  backspace: "⌫",
} satisfies Record<string, string>;
/** Spoken names for the key symbols, read by screen readers. */
export type KeyHintLabels = {
  command: string;
  control: string;
  option: string;
  shift: string;
  enter: string;
  up: string;
  down: string;
  left: string;
  right: string;
  backspace: string;
};

const defaultLabels: KeyHintLabels = {
  command: "Command",
  control: "Control",
  option: "Option",
  shift: "Shift",
  enter: "Enter",
  up: "Up",
  down: "Down",
  left: "Left",
  right: "Right",
  backspace: "Backspace",
};

const spoken = {
  "⌘": "command",
  "⌃": "control",
  "⌥": "option",
  "⇧": "shift",
  "↵": "enter",
  "↑": "up",
  "↓": "down",
  "←": "left",
  "→": "right",
  "⌫": "backspace",
} satisfies Record<string, keyof KeyHintLabels>;

/** Turns "mod+shift+k" into the keys for this platform. */
export function formatKeys(combo: string, onMac: boolean) {
  return combo
    .split("+")
    .map((k) => k.trim().toLowerCase())
    .filter(Boolean)
    .map((k) => {
      const platform = onMac ? mac : other;
      if (isKeyOf(k, platform)) {
        return platform[k];
      }
      return isKeyOf(k, common) ? common[k] : k.toUpperCase();
    });
}

export type KeyComboProps = Omit<React.ComponentProps<"span">, "children"> & {
  /** Keys joined by "+", e.g. "mod+k", "shift+enter". `mod` is ⌘ on Mac and Ctrl elsewhere. */
  keys: string;
  size?: keyof typeof sizes;
  /** Spoken key names, for translating. */
  labels?: Partial<KeyHintLabels>;
};

/**
 * A shortcut as separate key chips, adapted to the viewer's platform. The chips
 * stay left to right in RTL text, since the keys are Latin.
 */
export function KeyCombo({
  keys,
  size = "sm",
  labels: labelOverrides,
  className,
  ...props
}: KeyComboProps) {
  const onMac = useIsMac();
  const parts = formatKeys(keys, onMac);
  const labels = useLabels("key-hint", defaultLabels, labelOverrides);
  return (
    <span
      dir="ltr"
      className={cn("inline-flex items-center gap-0.5 align-middle", className)}
      {...props}
    >
      <span className="sr-only">
        {parts.map((p) => (isKeyOf(p, spoken) ? labels[spoken[p]] : p)).join(" ")}
      </span>
      {parts.map((part, i) => (
        <Kbd key={i} size={size} aria-hidden="true">
          {part}
        </Kbd>
      ))}
    </span>
  );
}
