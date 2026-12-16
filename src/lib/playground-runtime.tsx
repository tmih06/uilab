"use client";

import type { ComponentType } from "react";
import { createContext, createElement, useContext, useEffect, useMemo, useRef } from "react";

export type PlaygroundPropPatch =
  | { __pg: "value"; value: unknown }
  | { __pg: "data-preset"; preset: "1 item" | "empty" | "null" }
  | { __pg: "object-merge"; patch: Record<string, unknown> }
  | { __pg: "json"; value: unknown }
  | { __pg: "date"; value: string }
  | { __pg: "format"; propName: string; preset: string };

export type PlaygroundRuntimeContext = {
  slug: string;
  primaryTarget: string;
  byTarget: Record<string, Record<string, PlaygroundPropPatch>>;
  onSnapshot?: (target: string, props: Record<string, unknown>) => void;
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

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isReactComponentExport(
  value: unknown,
): value is ComponentType<Record<string, unknown>> {
  if (typeof value === "function") {
    return true;
  }
  if (typeof value === "object" && value !== null && "$$typeof" in value) {
    return value.$$typeof !== REACT_CONTEXT_TYPE;
  }
  return false;
}

function resolveFormatter(propName: string, preset: string): unknown {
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
  rawValue: unknown,
  patch: PlaygroundPropPatch,
): { apply: true; value: unknown } | { apply: false } {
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

function applyOverrides(
  rawProps: Record<string, unknown>,
  ctx: PlaygroundRuntimeContext,
  name: string,
): Record<string, unknown> {
  const star =
    ctx.primaryTarget === name || ctx.primaryTarget === "*"
      ? ctx.byTarget["*"]
      : undefined;
  const own = ctx.byTarget[name];
  if (!star && !own) {
    return rawProps;
  }
  let merged: Record<string, unknown> | undefined;
  for (const map of [star, own]) {
    if (!map) {
      continue;
    }
    for (const [propName, patch] of Object.entries(map)) {
      const resolved = applyPatch(
        merged ? merged[propName] : rawProps[propName],
        patch,
      );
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
 * dynamically inspect its initial props and override any prop from the inspector.
 * Never alters raw source files under `registry/`.
 */
export function __wrapPlayground(exported: unknown, slug: string, name: string): unknown {
  if (!isReactComponentExport(exported)) {
    return exported;
  }
  const Component = exported;
  const token = `${slug}:${name}`;

  function PlaygroundWrapped(rawProps: Record<string, unknown>) {
    const ctx = useContext(PlaygroundPropsContext);
    const ancestors = useContext(PlaygroundAncestorsContext);
    const reportedRef = useRef(false);
    const nextAncestors = useMemo(() => {
      const next = new Set(ancestors);
      next.add(token);
      return next;
    }, [ancestors]);

    useEffect(() => {
      if (!ctx || ctx.slug !== slug || !ctx.onSnapshot || reportedRef.current) {
        return;
      }
      reportedRef.current = true;
      ctx.onSnapshot(name, rawProps);
    });

    if (!ctx || ctx.slug !== slug || ancestors.has(token)) {
      return createElement(Component, rawProps);
    }

    const mergedProps = applyOverrides(rawProps, ctx, name);
    return createElement(
      PlaygroundAncestorsContext.Provider,
      { value: nextAncestors },
      createElement(Component, mergedProps),
    );
  }

  PlaygroundWrapped.displayName = name;
  return PlaygroundWrapped;
}
