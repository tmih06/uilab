// uilab (https://uilab.tmih06.com) · MIT License
// Copyright (c) 2026 TUFFUI contributors
// Copyright (c) 2026 tmih06
"use client";

import {
  ScrollArea as UiScrollArea,
  ScrollAreaContent,
  ScrollAreaScrollbar,
  ScrollAreaThumb,
  ScrollAreaViewport,
} from "@ui-sdk/react/scroll-area";
import { easeOut, radius, tint } from "@/lib/recipes";
import { cn } from "@/lib/utils";

export type ScrollAreaProps = {
  /** Names the scrolling region for screen readers; without it it is no landmark. */
  label?: string;
  /** The frame: give it its height here. */
  className?: string;
  /** Padding and layout of the scrolling content. */
  contentClassName?: string;
  children: React.ReactNode;
};

/**
 * A solid framed region that scrolls, with a scrollbar that stays clear of the
 * rounded corners. ui-sdk keeps the native scrolling and keyboard access.
 */
export function ScrollArea({
  label,
  className,
  contentClassName,
  children,
}: ScrollAreaProps) {
  return (
    <UiScrollArea
      type="auto"
      className={cn(
        "relative flex min-h-0 min-w-0 flex-col overflow-hidden bg-surface",
        radius.panel,
        className,
      )}
    >
      <ScrollAreaViewport
        role={label ? "region" : undefined}
        aria-label={label}
        className="min-h-0 w-full flex-1 -outline-offset-2"
      >
        <ScrollAreaContent className={cn("py-3 ps-3 pe-4", contentClassName)}>
          {children}
        </ScrollAreaContent>
      </ScrollAreaViewport>
      <ScrollAreaScrollbar
        className={cn(
          // Margins, not insets: ui-sdk positions the bar with inline styles.
          "my-2 me-1 w-1.5 opacity-0 transition-opacity duration-200 data-visible:opacity-100",
          easeOut,
        )}
      >
        <ScrollAreaThumb className={cn("w-full rounded-full", tint.thumb)} />
      </ScrollAreaScrollbar>
    </UiScrollArea>
  );
}
