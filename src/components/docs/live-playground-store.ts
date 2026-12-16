"use client";

import { useSyncExternalStore } from "react";

export type LivePlaygroundSnapshot = {
  slug: string;
  usage: string;
  /** True when the component has a playground.ts snippet builder or non-default props. */
  hasCustomUsage: boolean;
  themeTokens: string;
  isCustomTheme: boolean;
  layoutTweaks: string;
};

let current: LivePlaygroundSnapshot | undefined;
const listeners = new Set<() => void>();

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export function publishLivePlayground(next: LivePlaygroundSnapshot | undefined) {
  if (
    current &&
    next &&
    current.slug === next.slug &&
    current.usage === next.usage &&
    current.hasCustomUsage === next.hasCustomUsage &&
    current.themeTokens === next.themeTokens &&
    current.isCustomTheme === next.isCustomTheme &&
    current.layoutTweaks === next.layoutTweaks
  ) {
    return;
  }
  current = next;
  for (const listener of listeners) {
    listener();
  }
}

export function useLivePlayground(slug: string): LivePlaygroundSnapshot | undefined {
  const snapshot = useSyncExternalStore(
    subscribe,
    () => current,
    () => undefined,
  );
  return snapshot?.slug === slug ? snapshot : undefined;
}
