import { useCallback, useEffect, useRef, useState } from "react";
import type { MouseEvent } from "react";
// The native View Transitions API needs the DOM updated inside its callback; React's
// <ViewTransition>, which flushSync would skip, is not used here.
import { flushSync } from "react-dom";
import { crossFade } from "@/components/site/theme-toggle";
import { forceReducedMotion } from "@/lib/forced-motion";

/** A preview theme choice: follow the page, or pin one side. */
export type PreviewThemeMode = "system" | "light" | "dark";

/** A theme for one preview; `undefined` follows the page. */
export function usePreviewTheme() {
  const [theme, setTheme] = useState<"light" | "dark">();

  const toggle = (event: MouseEvent<HTMLElement>) => {
    const dark = event.currentTarget.closest(".light, .dark")?.classList.contains("dark");
    crossFade(() => flushSync(() => setTheme(dark ? "light" : "dark")));
  };

  const setMode = useCallback(
    (mode: PreviewThemeMode) =>
      crossFade(() => flushSync(() => setTheme(mode === "system" ? undefined : mode))),
    [],
  );

  const mode: PreviewThemeMode = theme ?? "system";
  return {
    theme,
    toggle,
    setMode,
    mode,
    follow: () => setTheme(undefined),
  };
}

/** Tries a preview in reduced motion, whatever the device asks for. */
export function useForcedMotion() {
  const [reduced, setReduced] = useState(false);
  const undo = useRef<() => void>(undefined);

  const change = useCallback((next: boolean) => {
    undo.current?.();
    undo.current = next ? forceReducedMotion() : undefined;
    setReduced(next);
  }, []);

  useEffect(() => () => undo.current?.(), []);

  return [reduced, change] as const;
}
