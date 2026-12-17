"use client";

import { createContext, useContext, useMemo, useState } from "react";
import type { PlaygroundValues } from "./playground";

export type PlaygroundScalar = string | number | boolean;

type PlaygroundStateWriter = {
  values: PlaygroundValues;
  setValue: (key: string, value: PlaygroundScalar) => void;
};

const PlaygroundStateContext = createContext<PlaygroundStateWriter | null>(null);

/** Publishes inspector edits to demos as the one shared playground state. */
export function PlaygroundStateProvider({
  values,
  onValueChange,
  children,
}: {
  values?: PlaygroundValues;
  onValueChange?: (key: string, value: PlaygroundScalar) => void;
  children: React.ReactNode;
}) {
  const writer = useMemo(
    () => (onValueChange && values ? { values, setValue: onValueChange } : null),
    [values, onValueChange],
  );
  return (
    <PlaygroundStateContext.Provider value={writer}>
      {children}
    </PlaygroundStateContext.Provider>
  );
}

export type PlaygroundValueCodec<T> = {
  read?: (raw: PlaygroundScalar | undefined, fallback: T) => T;
  write?: (value: T) => PlaygroundScalar;
};

function defaultRead<T extends PlaygroundScalar>(
  raw: PlaygroundScalar | undefined,
  fallback: T,
): T {
  if (typeof raw === typeof fallback && raw !== undefined) {
    // TypeScript cannot narrow a scalar to a generic scalar subtype.
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion
    return raw as T;
  }
  return fallback;
}

/**
 * A useState pair backed by the detail page's inspector when it is present.
 * In quick views and card thumbnails there is no inspector, so it degrades to
 * ordinary local state. The codec maps semantic panel values (for example
 * "checked") to component values (for example `true`).
 */
export function usePlaygroundValue<T extends PlaygroundScalar>(
  key: string,
  fallback: T,
  codec?: PlaygroundValueCodec<T>,
): [T, (next: T | ((previous: T) => T)) => void] {
  const writer = useContext(PlaygroundStateContext);
  const shared = writer !== null;
  const [local, setLocal] = useState(fallback);
  const read = codec?.read ?? defaultRead;
  const write = codec?.write ?? ((value: T) => value);
  const value = shared ? read(writer.values[key], fallback) : local;

  const isUpdater = (input: T | ((previous: T) => T)): input is (previous: T) => T =>
    typeof input === "function";
  const setValue = (next: T | ((previous: T) => T)) => {
    const resolved = isUpdater(next) ? next(value) : next;
    if (shared) {
      writer.setValue(key, write(resolved));
    } else {
      setLocal(resolved);
    }
  };

  return [value, setValue];
}
