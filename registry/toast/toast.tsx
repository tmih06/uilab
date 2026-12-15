// uilab (https://uilab.tmih06.com) · MIT License
// Copyright (c) 2026 tmih06
"use client";

import { useEffect } from "react";
import { Toaster as DingToaster, toast } from "@yusufceng1z/ding-react";
import { ICONS } from "@yusufceng1z/ding";
import type {
  HeldMode,
  Position,
  PromiseMessages,
  SpringConfig,
  SpringSettings,
  Theme,
  ToastAction,
  ToastIcons,
  ToastItem,
  ToastLabels,
  ToastOptions,
  ToastPatch,
  ToastType,
  ToasterState,
} from "@yusufceng1z/ding";
import { useLabels } from "@/components/ui/i18n";

export { toast };
export type {
  HeldMode,
  Position,
  Position as ToastPosition,
  PromiseMessages,
  SpringConfig,
  SpringSettings,
  Theme,
  Theme as ToastTheme,
  ToastAction,
  ToastIcons,
  ToastItem,
  ToastLabels,
  ToastOptions,
  ToastPatch,
  ToastType,
  ToasterState,
};

export type ToasterLabels = ToastLabels;

const defaultLabels: ToasterLabels = {
  region: "Notifications",
  dismiss: "Dismiss notification",
};

// Ding treats undefined configuration as unchanged; explicit defaults let
// removing a prop restore the original behavior.
const defaultSprings: SpringSettings = {
  enter: { stiffness: 320, damping: 26 },
  morph: { stiffness: 340, damping: 27 },
  stack: { stiffness: 400, damping: 36 },
};
const defaultIcons = Object.fromEntries(
  Object.entries(ICONS).map(([type, paths]) => [type, [...paths]]),
) as ToastIcons;

/*
 * Ding's documented theming surface is its CSS variables. Point them at the
 * registry theme so a toast takes the same solid surface, status colours and
 * floating shadow as every other popup.
 */
const toasterCss = `
.tst-viewport {
  z-index: 60;
  font-family: inherit;
  --tst-bg: var(--surface-inset);
  --tst-fg: var(--foreground);
  --tst-ring: var(--border);
  --tst-success: var(--positive);
  --tst-error: var(--negative);
  --tst-warning: var(--warning);
  --tst-info: var(--brand);
  --tst-radius: 16px;
  --tst-shadow: 0 0 0 0.5px rgb(0 0 0 / 0.08), 0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.06);
}
.dark .tst-viewport {
  --tst-bg: var(--surface-raised);
  --tst-shadow: 0 0 0 0.5px rgb(255 255 255 / 0.08), 0 16px 40px -12px rgb(0 0 0 / 0.7);
}
`;

export type ToasterProps = {
  /** Where the toast sits. */
  position?: Position;
  /** Light, dark, or the operating system's theme. */
  theme?: Theme;
  /** UI strings, for translating. */
  labels?: Partial<ToasterLabels>;
  /** Content Security Policy nonce for ding's injected stylesheet. */
  nonce?: string;
  /** Soft status sounds, or a custom player called with the toast type. Off by default. */
  sound?: boolean | ((type: ToastType) => void);
  /** Built-in sound volume, from 0 to 1. */
  volume?: number;
  /** How a sticky toast shares the screen when another toast arrives. */
  held?: HeldMode;
  /** Spring tuning for enter, morph and stack movement. */
  springs?: SpringSettings;
  /** Replacement status icons as SVG path strings on a 24×24 grid. */
  icons?: ToastIcons;
};

/**
 * Mount once near the root, then call `toast.success()` and friends from
 * anywhere. Ding keeps one toast morphing in place, with spring motion,
 * keyboard dismissal, live regions and reduced-motion support.
 */
export function Toaster({
  position = "bottom-right",
  theme = "system",
  labels: labelOverrides,
  nonce,
  sound = false,
  volume = 0.5,
  held = "list",
  springs = defaultSprings,
  icons = defaultIcons,
}: ToasterProps) {
  const labels = useLabels("toast", defaultLabels, labelOverrides);

  useEffect(() => {
    toast.configure({
      sound,
      volume,
      held,
      springs: {
        enter: { ...defaultSprings.enter, ...springs?.enter },
        morph: { ...defaultSprings.morph, ...springs?.morph },
        stack: { ...defaultSprings.stack, ...springs?.stack },
      },
      icons: { ...defaultIcons, ...icons },
    });
  }, [sound, volume, held, springs, icons]);

  return (
    <>
      <style>{toasterCss}</style>
      <DingToaster position={position} theme={theme} labels={labels} nonce={nonce} />
    </>
  );
}
