// uilab (https://uilab.tmih06.com) · MIT License
// Copyright (c) 2026 TUFFUI contributors
// Copyright (c) 2026 tmih06
"use client";

import {
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";

/** Round svg geometry to two decimals: precise enough for rendering, compact in the DOM. */
export const round = (n: number) => Math.round(n * 100) / 100;

/** SVG path data for one circle. Combined paths avoid one DOM node per dot. */
export function circlePath(cx: number, cy: number, r: number) {
  const diameter = round(r * 2);
  return `M${round(cx - r)} ${round(cy)}a${r} ${r} 0 1 0 ${diameter} 0a${r} ${r} 0 1 0 ${-diameter} 0`;
}

/** Narrow an arbitrary string to a key the dictionary actually has. */
export function isKeyOf<T extends object>(
  key: string,
  dict: T,
): key is Extract<keyof T, string> {
  return Object.hasOwn(dict, key);
}

type WidthListener = (width: number) => void;

const widthListeners = new Map<Element, WidthListener>();
let widthObserver: ResizeObserver | undefined;

function observeWidth(el: Element, listener: WidthListener) {
  widthObserver ??= new ResizeObserver((entries) => {
    for (const entry of entries) {
      widthListeners.get(entry.target)?.(entry.contentRect.width);
    }
  });
  widthListeners.set(el, listener);
  widthObserver.observe(el);
  return () => {
    widthListeners.delete(el);
    widthObserver?.unobserve(el);
  };
}

/**
 * Measure an element's width once layout exists, then keep it in sync.
 * Width starts null so charts draw once at their real size instead of animating
 * from a guessed width. Pass `"self"` or `"outer"` when the caller also needs
 * the surrounding direction.
 */
export function useElementWidth(fallback = 560, direction?: "self" | "outer") {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState<number | null>(null);
  const [rtl, setRtl] = useState(false);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) {
      return;
    }
    const measure = (next: number) =>
      setWidth((current) => (current === next ? current : next));
    measure(el.getBoundingClientRect().width);
    if (direction) {
      const target = direction === "outer" ? el.parentElement?.parentElement : el;
      setRtl(!!target && getComputedStyle(target).direction === "rtl");
    }
    return observeWidth(el, measure);
  }, [direction]);

  return [ref, width ?? fallback, width !== null, rtl] as const;
}

/** Clamp a number between two bounds. */
export const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

/** Sum a numeric array without allocating intermediate values. */
export const sum = (values: Array<number> | undefined = []) =>
  values.reduce((total, value) => total + value, 0);

/** Cumulative sums before each item: [a, b, c] → [0, a, a + b]. */
export function prefixSums(values: Array<number>) {
  const out: Array<number> = [];
  let total = 0;
  for (const value of values) {
    out.push(total);
    total += value;
  }
  return out;
}

/** English plural in default labels; translations replace the whole label function. */
export const plural = (count: number, word: string) =>
  `${count} ${word}${count === 1 ? "" : "s"}`;

/**
 * Controlled or uncontrolled state. `undefined` means uncontrolled; any other
 * value, including null, is a controlled value and is echoed back.
 */
export function useControllable<T>(
  value: T | undefined,
  onChange: ((value: T) => void) | undefined,
  initial: T,
) {
  const [inner, setInner] = useState(initial);
  const controlled = value !== undefined;
  const set = useCallback(
    (next: T) => {
      if (!controlled) {
        setInner(next);
      }
      onChange?.(next);
    },
    [controlled, onChange],
  );
  return [controlled ? value : inner, set] as const;
}

const neverSubscribe = () => () => {};

/** False during prerendering and the first client render, true after hydration. */
export const useHydrated = () =>
  useSyncExternalStore(
    neverSubscribe,
    () => true,
    () => false,
  );

/**
 * Run work when the browser is idle, with a timer fallback where
 * requestIdleCallback does not exist (Safari). Returns a cancellation cleanup.
 */
export function scheduleIdle(
  callback: () => void,
  {
    timeout = 2000,
    fallbackDelay = 200,
  }: { timeout?: number; fallbackDelay?: number } = {},
) {
  if ("requestIdleCallback" in window) {
    const id = window.requestIdleCallback(callback, { timeout });
    return () => window.cancelIdleCallback(id);
  }
  const id = setTimeout(callback, fallbackDelay);
  return () => clearTimeout(id);
}
