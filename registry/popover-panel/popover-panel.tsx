// uilab (https://uilab.tmih06.com) · MIT License
// Copyright (c) 2026 TUFFUI contributors
// Copyright (c) 2026 tmih06
"use client";

import { useLabels } from "@/components/ui/i18n";
import { X } from "@phosphor-icons/react";
import {
  Popover as UiPopover,
  PopoverClose as UiPopoverClose,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from "@ui-sdk/react/popover";
import { isValidElement, useState } from "react";
import { IconButton } from "@/components/ui/action-button";
import { popup } from "@/lib/recipes";
import { cn } from "@/lib/utils";

export type PopoverProps = {
  /** A single button-like element that toggles the panel. */
  trigger: React.ReactElement;
  children: React.ReactNode;
  /** Optional heading; also names the dialog for screen readers. */
  title?: React.ReactNode;
  /** Shows a close button in the header. */
  showClose?: boolean;
  side?: "top" | "right" | "bottom" | "left";
  align?: "start" | "center" | "end";
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Your own UI strings, for translating. */
  labels?: Partial<PopoverLabels>;
  className?: string;
};

export type PopoverLabels = {
  /** The close button's accessible name. */
  close: string;
};

const defaultLabels: PopoverLabels = { close: "Close" };

/**
 * A panel anchored to its trigger. It grows from the trigger, closes on
 * outside click or Esc, and keeps focus inside while open.
 */
export function Popover({
  trigger,
  children,
  title,
  showClose = false,
  side = "bottom",
  align = "center",
  open,
  onOpenChange,
  labels: labelOverrides,
  className,
}: PopoverProps) {
  const labels = useLabels("popover-panel", defaultLabels, labelOverrides);
  // Keyboard changes appear instantly; pointer changes scale in gently.
  const [instant, setInstant] = useState(false);

  return (
    <UiPopover
      open={open}
      onOpenChange={(next, details) => {
        setInstant(details.source === "keyboard");
        onOpenChange?.(next);
      }}
    >
      <PopoverTrigger render={trigger} />
      <PopoverContent
        side={side}
        align={align}
        sideOffset={8}
        collisionPadding={12}
        aria-label={typeof title === "string" ? title : undefined}
        data-instant={instant || undefined}
        className={cn(
          popup,
          "w-72 rounded-[1.25rem] p-3 text-sm duration-[180ms] data-ending-style:duration-[120ms]",
          className,
        )}
      >
        {(title || showClose) && (
          <div className="mb-2 flex items-center gap-2 ps-1">
            {title && (
              <PopoverTitle className="flex-1 text-[0.9375rem] font-medium">
                {title}
              </PopoverTitle>
            )}
            {showClose && (
              <UiPopoverClose
                render={
                  <IconButton
                    icon={X}
                    iconWeight="bold"
                    label={labels.close}
                    className="-my-1 ms-auto"
                  />
                }
              />
            )}
          </div>
        )}
        {children}
      </PopoverContent>
    </UiPopover>
  );
}

/** Closes the popover it's inside of, e.g. around a Save button. */
export function PopoverClose({
  asChild,
  children,
  render,
  ...props
}: React.ComponentProps<typeof UiPopoverClose> & { asChild?: boolean }) {
  const child = asChild && isValidElement(children) ? children : undefined;
  return (
    <UiPopoverClose render={child ?? render} {...props}>
      {asChild ? undefined : children}
    </UiPopoverClose>
  );
}
