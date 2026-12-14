// uilab (https://uilab.tmih06.com) · MIT License
// Copyright (c) 2026 tmih06
"use client";

import { TextMorph as Torph } from "torph/react";
import type { TextMorphProps as TorphProps } from "torph/react";
import { useLocale } from "@/components/ui/i18n";
import { CSS_EASE_OUT } from "@/lib/motion-tokens";
import { cn } from "@/lib/utils";

export type TextMorphProps = Omit<TorphProps, "children" | "as" | "locale"> & {
  /** Text, or a number formatted with `format` or the active locale. */
  value: string | number;
  format?: (value: number) => string;
  /** Overrides the nearest I18nProvider locale for number formatting and segmentation. */
  locale?: string;
  className?: string;
};

/**
 * Text that changes by morphing the characters that changed instead of swapping
 * the whole string. Numbers move by place value; reduced motion collapses the
 * morph to an instant update. Powered by torph.
 */
export function TextMorph({
  value,
  format,
  locale,
  className,
  ...props
}: TextMorphProps) {
  const activeLocale = useLocale(locale);
  const text = typeof value === "number" && format ? format(value) : value;

  return (
    <Torph
      as="span"
      locale={activeLocale}
      duration={400}
      ease={CSS_EASE_OUT}
      {...props}
      className={cn("inline-block tabular-nums", className)}
    >
      {text}
    </Torph>
  );
}
