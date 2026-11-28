// uilab (https://uilab.tmih06.com) · MIT License
// Copyright (c) 2026 TUFFUI contributors
// Copyright (c) 2026 tmih06
"use client";

import {
  Tooltip as UiTooltip,
  TooltipContent,
  TooltipTrigger,
} from "@ui-sdk/react/tooltip";
import { cloneElement, isValidElement } from "react";
import { cn } from "@/lib/utils";

export type TooltipProps = {
  content: React.ReactNode;
  /** A single focusable element; the tooltip names or describes it. */
  children: React.ReactElement<{ title?: string }>;
  side?: "top" | "bottom";
  align?: "start" | "center" | "end";
  /** Hover delay for the first tooltip, in ms. Focus always opens instantly. */
  delay?: number;
  className?: string;
};

/** Small hint anchored to its trigger, scaling in from the trigger's side. */
export function Tooltip({
  content,
  children,
  side = "top",
  align = "center",
  delay = 300,
  className,
}: TooltipProps) {
  // Drop any native title (IconButton sets one) so the hint doesn't show twice.
  const trigger = isValidElement(children)
    ? cloneElement(children, { title: undefined })
    : children;

  return (
    <UiTooltip delay={delay}>
      <TooltipTrigger render={trigger} />
      <TooltipContent
        side={side}
        align={align}
        sideOffset={6}
        className={cn(
          "pointer-events-none z-50 w-max max-w-64 origin-(--transform-origin) rounded-xl bg-surface-raised px-2.5 py-1.5 text-xs text-foreground transition-[opacity,scale] duration-[125ms] ease-[cubic-bezier(0.23,1,0.32,1)] data-ending-style:scale-[0.97] data-ending-style:opacity-0 data-starting-style:scale-[0.97] data-starting-style:opacity-0 motion-reduce:scale-100 motion-reduce:transition-none",
          className,
        )}
      >
        {content}
      </TooltipContent>
    </UiTooltip>
  );
}
