import { useSyncExternalStore } from "react";

/**
 * The open modal that page-level tools should mount in. A modal sits in the
 * browser's top layer, above anything outside it whatever its z-index.
 */
let host: HTMLElement | null = null;
const listeners = new Set<() => void>();

export function setOverlayHost(next: HTMLElement | null) {
  host = next;
  for (const listener of listeners) {
    listener();
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useOverlayHost() {
  return useSyncExternalStore(
    subscribe,
    () => host,
    () => null,
  );
}
