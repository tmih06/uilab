import { useSyncExternalStore } from "react";

const listeners = new Set<() => void>();
let observer: MutationObserver | undefined;

const dark = () => document.documentElement.classList.contains("dark");

function subscribe(onChange: () => void) {
  if (!observer) {
    observer = new MutationObserver(() => {
      for (const listener of listeners) {
        listener();
      }
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });
  }
  listeners.add(onChange);
  return () => {
    listeners.delete(onChange);
    if (listeners.size === 0) {
      observer?.disconnect();
      observer = undefined;
    }
  };
}

/** Whether the site root is dark; updates when the theme toggle flips its class. */
export function useDarkTheme() {
  return useSyncExternalStore(subscribe, dark, () => true);
}
