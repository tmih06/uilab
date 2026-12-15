// uilab (https://uilab.tmih06.com) · MIT License
// Copyright (c) 2026 TUFFUI contributors
// Copyright (c) 2026 tmih06
"use client";

import {
  SegmentedControl as UiSegmentedControl,
  SegmentedControlIndicator,
  SegmentedControlItem,
} from "@ui-sdk/react/segmented-control";
import { useState } from "react";
import { CSS_EASE_IN_OUT, spring } from "@/lib/motion-tokens";
import { scrolling } from "@/lib/recipes";
import { cn } from "@/lib/utils";

export type SegmentedOption<T extends string = string> = {
  value: T;
  label: React.ReactNode;
  disabled?: boolean;
};

export type SegmentedProps<T extends string = string> = {
  options: Array<SegmentedOption<T>>;
  value?: T;
  defaultValue?: T;
  /** `keyboard` tells a key press from a pointer, e.g. to skip an animation. */
  onValueChange?: (value: T, details: { keyboard: boolean }) => void;
  /** Accessible name for the group. */
  label: string;
  size?: "sm" | "md";
  className?: string;
};

/**
 * Segmented control with a sliding active pill. ui-sdk owns the radio behavior,
 * roving focus, arrow keys, form participation and right-to-left direction.
 */
export function Segmented<T extends string = string>({
  options,
  value: valueProp,
  defaultValue,
  onValueChange,
  label,
  size = "sm",
  className,
}: SegmentedProps<T>) {
  // Keyboard changes jump instantly; pointer changes slide the pill.
  const [instant, setInstant] = useState(false);
  const [inner, setInner] = useState(defaultValue ?? options[0]?.value);
  const value = valueProp ?? inner;

  return (
    <UiSegmentedControl
      aria-label={label}
      value={value}
      onValueChange={(next, details) => {
        setInstant(details.source === "keyboard");
        if (next !== null) {
          if (valueProp === undefined) {
            setInner(next);
          }
          onValueChange?.(next, { keyboard: details.source === "keyboard" });
        }
      }}
      className={cn(
        scrolling.hiddenX,
        "relative isolate inline-flex max-w-full min-w-0 items-center rounded-full bg-tint-soft p-0.5",
        size === "sm" ? "h-8" : "h-9",
        className,
      )}
    >
      <SegmentedControlIndicator
        data-instant={instant || undefined}
        className={cn(
          "absolute -z-10 rounded-full bg-surface-raised transition-[top,left,width,height] data-[activation-direction=none]:transition-none data-[instant]:transition-none motion-reduce:transition-none",
        )}
        style={{
          top: "var(--segmented-control-indicator-top)",
          left: "var(--segmented-control-indicator-left)",
          width: "var(--segmented-control-indicator-width)",
          height: "var(--segmented-control-indicator-height)",
          transitionDuration: instant ? "0ms" : `${spring.duration * 1000}ms`,
          transitionTimingFunction: CSS_EASE_IN_OUT,
        }}
      />
      {options.map((option) => (
        <SegmentedControlItem
          key={option.value}
          value={option.value}
          disabled={option.disabled}
          className={cn(
            "relative h-full shrink-0 rounded-full font-medium whitespace-nowrap transition-[color,scale] duration-150 ease-ui-out active:scale-[0.97] disabled:opacity-40",
            size === "sm" ? "px-3 text-[0.8125rem]" : "px-4 text-sm",
            "text-muted-foreground hover:text-foreground data-checked:text-foreground",
          )}
        >
          {option.label}
        </SegmentedControlItem>
      ))}
    </UiSegmentedControl>
  );
}
