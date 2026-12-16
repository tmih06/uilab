// uilab (https://uilab.tmih06.com) · MIT License
// Copyright (c) 2026 tmih06
"use client";

import { createContext, useContext, useMemo } from "react";
import type { ReactNode } from "react";

/**
 * Translated strings by component, for one language:
 * `{ "stat-grid": { loading: "…" } }`. A component's own keys are its
 * `Labels` type; anything left out stays in English.
 */
// Open by design: components are installed one by one, each with its own keys.
// oxlint-disable-next-line quality/no-unsafe-dictionary-type
export type Messages = { readonly [component: string]: object };

// Open by design: components are installed one by one, each with its own keys.
// oxlint-disable-next-line quality/no-unsafe-dictionary-type
type I18n = { locale?: string; messages?: Messages };

const I18nContext = createContext<I18n>({});

export type I18nProviderProps = I18n & { children: ReactNode };

/**
 * Sets the language for every component below it. `locale` formats numbers and
 * dates; set `dir` and `lang` on your own markup for right-to-left languages.
 */
export function I18nProvider({ locale, messages, children }: I18nProviderProps) {
  const value = useMemo(() => ({ locale, messages }), [locale, messages]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

/** Merge defaults with label overrides for a pure helper that cannot read the provider. */
export function mergeLabels<T extends object>(
  defaults: T,
  ...overrides: Array<Partial<T> | undefined>
): T {
  const merged = { ...defaults };
  for (const override of overrides) {
    if (override) {
      Object.assign(merged, override);
    }
  }
  return merged;
}

/** One component's strings: built in, then the provider's, then the `labels` prop. */
export function useLabels<T extends object>(
  component: string,
  defaults: T,
  overrides?: Partial<T>,
): T {
  const { messages } = useContext(I18nContext);
  const translated = messages?.[component];
  return useMemo(
    () => ({ ...defaults, ...translated, ...overrides }),
    [defaults, translated, overrides],
  );
}

/** The nearest provider's language and strings, if there is one. */
export function useI18n() {
  return useContext(I18nContext);
}

/** The `locale` prop, else the provider's, else `en-US`. */
export function useLocale(locale?: string) {
  const provided = useI18n().locale;
  return locale ?? provided ?? "en-US";
}
