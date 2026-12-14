// uilab (https://uilab.tmih06.com) · MIT License
// Copyright (c) 2026 tmih06
"use client";

import { Toaster as DingToaster, toast } from "@yusufceng1z/ding-react";
import type { Position, Theme, ToastLabels } from "@yusufceng1z/ding-react";
import { useLabels } from "@/components/ui/i18n";

export { toast };
export type { Position as ToastPosition, Theme as ToastTheme, ToastLabels };

export type ToasterLabels = ToastLabels;

const defaultLabels: ToasterLabels = {
  region: "Notifications",
  dismiss: "Dismiss notification",
};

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
}: ToasterProps) {
  const labels = useLabels("toast", defaultLabels, labelOverrides);

  return (
    <>
      <style>{toasterCss}</style>
      <DingToaster position={position} theme={theme} labels={labels} nonce={nonce} />
    </>
  );
}
