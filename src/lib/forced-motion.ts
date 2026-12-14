import { hasReducedMotionListener, prefersReducedMotion } from "motion/react";

/**
 * Makes scripts see a reduced-motion preference until the returned undo runs:
 * both Motion's own flag and `matchMedia`. Components read it as they mount, so
 * remount them afterwards. CSS is covered by `data-motion="reduced"`.
 */
export function forceReducedMotion() {
  const matchMedia = window.matchMedia;
  const before = {
    matches: prefersReducedMotion.current,
    listening: hasReducedMotionListener.current,
  };
  window.matchMedia = (query) => {
    if (!query.includes("prefers-reduced-motion")) {
      return matchMedia.call(window, query);
    }
    const forced = new EventTarget();
    return Object.assign(forced, {
      media: query,
      matches: !query.includes("no-preference"),
      onchange: null,
      addListener: () => undefined,
      removeListener: () => undefined,
    });
  };
  prefersReducedMotion.current = true;
  hasReducedMotionListener.current = true;

  return () => {
    window.matchMedia = matchMedia;
    prefersReducedMotion.current = before.matches;
    hasReducedMotionListener.current = before.listening;
  };
}
