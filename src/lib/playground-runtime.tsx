"use client";

import type { ComponentType } from "react";
import {
  createContext,
  createElement,
  useContext,
  useEffect,
  useMemo,
  useRef,
} from "react";
import type {
  PlaygroundCallback,
  PlaygroundFormatter,
  PlaygroundProps,
  PlaygroundPropValue,
} from "./playground";

export type PlaygroundPropPatch =
  | { __pg: "value"; value: PlaygroundPropValue }
  | { __pg: "data-preset"; preset: "1 item" | "empty" | "null" }
  | { __pg: "object-merge"; patch: PlaygroundProps }
  | { __pg: "json"; value: PlaygroundPropValue }
  | { __pg: "date"; value: string }
  | { __pg: "format"; propName: string; preset: string };

export type PlaygroundRuntimeContext = {
  slug: string;
  primaryTarget: string;
  byTarget: Record<string, Record<string, PlaygroundPropPatch>>;
  /** Callback prop names per target (`on<Prop>Change`) to mirror component interactions. */
  syncCallbacks?: Record<string, ReadonlyArray<string>>;
  /** Callback-to-controlled-prop names per target when they differ by convention. */
  syncBindings?: Record<string, Record<string, string>>;
  onSnapshot?: (target: string, props: PlaygroundProps, isMount: boolean) => void;
  onPropChange?: (
    target: string,
    propName: string,
    value: PlaygroundPropValue,
    isControlled: boolean,
  ) => void;
};

const PlaygroundPropsContext = createContext<PlaygroundRuntimeContext | null>(null);
const EMPTY_ANCESTORS = new Set<string>();
const PlaygroundAncestorsContext = createContext<ReadonlySet<string>>(EMPTY_ANCESTORS);

const REACT_CONTEXT_TYPE = Symbol.for("react.context");

const COMPACT_FMT = new Intl.NumberFormat("en-US", {
  notation: "compact",
  maximumFractionDigits: 1,
});
const CURRENCY_FMT = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});
const PERCENT_FMT = new Intl.NumberFormat("en-US", {
  style: "percent",
  maximumFractionDigits: 1,
});
const SHORT_DATE_FMT = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});
const NUMERIC_DATE_FMT = new Intl.DateTimeFormat("en-US", {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  timeZone: "UTC",
});
const NARROW_MONTH_FMT = new Intl.DateTimeFormat("en-US", {
  month: "narrow",
  timeZone: "UTC",
});
const SHORT_MONTH_FMT = new Intl.DateTimeFormat("en-US", {
  month: "short",
  timeZone: "UTC",
});

type PlaygroundComponent = ComponentType<PlaygroundProps>;

function isPlainObject(value: PlaygroundPropValue): value is PlaygroundProps {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isPlaygroundCallback(value: PlaygroundPropValue): value is PlaygroundCallback {
  return typeof value === "function";
}

function isReactComponentExport(value: unknown): value is PlaygroundComponent {
  if (typeof value === "function") {
    return true;
  }
  if (typeof value === "object" && value !== null && "$$typeof" in value) {
    return value.$$typeof !== REACT_CONTEXT_TYPE;
  }
  return false;
}

function resolveFormatter(
  propName: string,
  preset: string,
): PlaygroundFormatter | undefined {
  if (propName === "formatDate") {
    if (preset === "iso") {
      return (d: Date) => d.toISOString().slice(0, 10);
    }
    if (preset === "numeric") {
      return (d: Date) => NUMERIC_DATE_FMT.format(d);
    }
    if (preset === "short") {
      return (d: Date) => SHORT_DATE_FMT.format(d);
    }
    return undefined;
  }
  if (propName === "formatMonth") {
    if (preset === "short") {
      return (d: Date) => SHORT_MONTH_FMT.format(d);
    }
    if (preset === "narrow") {
      return (d: Date) => NARROW_MONTH_FMT.format(d);
    }
    if (preset === "numeric") {
      return (d: Date) => String(d.getUTCMonth() + 1);
    }
    return undefined;
  }
  if (preset === "currency") {
    return (n: number) => CURRENCY_FMT.format(n);
  }
  if (preset === "compact") {
    return (n: number) => COMPACT_FMT.format(n);
  }
  if (preset === "percent") {
    return (n: number) => PERCENT_FMT.format(n > 1 ? n / 100 : n);
  }
  return undefined;
}

function applyPatch(
  rawValue: PlaygroundPropValue,
  patch: PlaygroundPropPatch,
): { apply: true; value: PlaygroundPropValue } | { apply: false } {
  switch (patch.__pg) {
    case "value":
    case "json":
      return { apply: true, value: patch.value };
    case "data-preset":
      if (patch.preset === "null") {
        return { apply: true, value: null };
      }
      if (patch.preset === "empty") {
        return { apply: true, value: [] };
      }
      if (Array.isArray(rawValue)) {
        return { apply: true, value: rawValue.slice(0, 1) };
      }
      return { apply: false };
    case "object-merge": {
      const base = isPlainObject(rawValue) ? rawValue : {};
      return { apply: true, value: { ...base, ...patch.patch } };
    }
    case "date": {
      const trimmed = patch.value.trim();
      if (
        !trimmed ||
        (/^\d{4}-/.test(trimmed) && !/^\d{4}-\d{2}-\d{2}/.test(trimmed)) ||
        Number.isNaN(Date.parse(trimmed))
      ) {
        return { apply: false };
      }
      return { apply: true, value: trimmed };
    }
    case "format": {
      const fn = resolveFormatter(patch.propName, patch.preset);
      return fn !== undefined ? { apply: true, value: fn } : { apply: false };
    }
  }
}

const CHANGE_CALLBACK_RE = /^on([A-Z][A-Za-z0-9]*)Change$/;

function callbackToPropName(
  cbName: string,
  bindings: Record<string, string> | undefined,
): string | null {
  const bound = bindings?.[cbName];
  if (bound) {
    return bound;
  }
  const match = CHANGE_CALLBACK_RE.exec(cbName);
  if (!match) {
    return null;
  }
  const stem = match[1];
  return stem[0].toLowerCase() + stem.slice(1);
}

function adaptSyncValue(
  slug: string,
  cbName: string,
  value: PlaygroundPropValue,
): PlaygroundPropValue {
  if (
    slug === "artifact-panel" &&
    cbName === "onVersionChange" &&
    isPlainObject(value) &&
    typeof value.id === "string"
  ) {
    return value.id;
  }
  return value;
}

function applyOverrides(
  rawProps: PlaygroundProps,
  ctx: PlaygroundRuntimeContext,
  name: string,
): PlaygroundProps {
  const star =
    ctx.primaryTarget === name || ctx.primaryTarget === "*"
      ? ctx.byTarget["*"]
      : undefined;
  const own = ctx.byTarget[name];
  if (!star && !own) {
    return rawProps;
  }
  let merged: PlaygroundProps | undefined;
  for (const map of [star, own]) {
    if (!map) {
      continue;
    }
    for (const [propName, patch] of Object.entries(map)) {
      const resolved = applyPatch(merged ? merged[propName] : rawProps[propName], patch);
      if (resolved.apply) {
        merged ??= { ...rawProps };
        merged[propName] = resolved.value;
      }
    }
  }
  return merged ?? rawProps;
}

/** Provides dynamic playground prop overrides to components inside the detail canvas. */
export function PlaygroundPropsProvider({
  value,
  children,
}: {
  value?: PlaygroundRuntimeContext;
  children: React.ReactNode;
}) {
  if (!value) {
    return children;
  }
  return createElement(PlaygroundPropsContext.Provider, { value }, children);
}

/**
 * Wraps a registry component export in the site runtime so the playground can
 * dynamically inspect its live props, sync interactive callbacks, and override
 * any prop from the inspector. Never alters raw source files under `registry/`.
 */
function isPlaygroundPropValue(value: unknown): value is PlaygroundPropValue {
  return (
    value === null ||
    value === undefined ||
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean" ||
    typeof value === "symbol" ||
    typeof value === "function" ||
    typeof value === "object"
  );
}

export function __wrapPlayground(
  exported: unknown,
  slug: string,
  name: string,
): PlaygroundComponent | PlaygroundPropValue {
  if (!isReactComponentExport(exported)) {
    return isPlaygroundPropValue(exported) ? exported : undefined;
  }
  const Component = exported;
  const token = `${slug}:${name}`;

  function PlaygroundWrapped(rawProps: PlaygroundProps) {
    const ctx = useContext(PlaygroundPropsContext);
    const ancestors = useContext(PlaygroundAncestorsContext);
    const prevRawRef = useRef<PlaygroundProps | null>(null);
    const nextAncestors = useMemo(() => {
      const next = new Set(ancestors);
      next.add(token);
      return next;
    }, [ancestors]);

    const active = Boolean(ctx && ctx.slug === slug && !ancestors.has(token));

    useEffect(() => {
      if (!active || !ctx?.onSnapshot) {
        prevRawRef.current = null;
        return;
      }
      const prev = prevRawRef.current;
      if (prev === null) {
        prevRawRef.current = { ...rawProps };
        ctx.onSnapshot(name, rawProps, true);
        return;
      }
      let hasChanges = false;
      const changed: PlaygroundProps = {};
      for (const key of Object.keys(rawProps)) {
        if (!Object.is(prev[key], rawProps[key])) {
          changed[key] = rawProps[key];
          hasChanges = true;
        }
      }
      for (const key of Object.keys(prev)) {
        if (!(key in rawProps) && prev[key] !== undefined) {
          changed[key] = undefined;
          hasChanges = true;
        }
      }
      prevRawRef.current = { ...rawProps };
      if (hasChanges) {
        ctx.onSnapshot(name, changed, false);
      }
    }, [active, ctx, rawProps]);

    const syncNames: Array<string> = [];
    if (active && ctx) {
      const seen = new Set<string>();
      for (const key of Object.keys(rawProps)) {
        if (CHANGE_CALLBACK_RE.test(key) && typeof rawProps[key] === "function") {
          seen.add(key);
        }
      }
      if (ctx.syncCallbacks) {
        if (ctx.primaryTarget === name || ctx.primaryTarget === "*") {
          for (const cb of ctx.syncCallbacks["*"] ?? []) {
            seen.add(cb);
          }
        }
        for (const cb of ctx.syncCallbacks[name] ?? []) {
          seen.add(cb);
        }
      }
      for (const cb of seen) {
        syncNames.push(cb);
      }
      syncNames.sort();
    }
    const syncKey = syncNames.join(",");

    const bindings = {
      ...ctx?.syncBindings?.["*"],
      ...ctx?.syncBindings?.[name],
    };
    const wrappers: Record<string, PlaygroundCallback> = {};
    for (const cbName of syncNames) {
      const propName = callbackToPropName(cbName, bindings);
      if (!propName) {
        continue;
      }
      wrappers[cbName] = (
        nextVal: PlaygroundPropValue,
        ...rest: ReadonlyArray<PlaygroundPropValue>
      ) => {
        const controlled = rawProps[propName] !== undefined;
        ctx?.onPropChange?.(
          name,
          propName,
          adaptSyncValue(ctx?.slug ?? "", cbName, nextVal),
          controlled,
        );
        const rawHandler = rawProps[cbName];
        if (rawHandler !== undefined && isPlaygroundCallback(rawHandler)) {
          return rawHandler(nextVal, ...rest);
        }
        return undefined;
      };
    }

    if (!active || !ctx) {
      return createElement(Component, rawProps);
    }

    const overriddenProps = applyOverrides(rawProps, ctx, name);
    if (!syncKey) {
      return createElement(
        PlaygroundAncestorsContext.Provider,
        { value: nextAncestors },
        createElement(Component, overriddenProps),
      );
    }

    const finalProps = { ...overriddenProps, ...wrappers };

    return createElement(
      PlaygroundAncestorsContext.Provider,
      { value: nextAncestors },
      createElement(Component, finalProps),
    );
  }

  PlaygroundWrapped.displayName = name;
  return PlaygroundWrapped;
}
