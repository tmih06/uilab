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
          "z-50 w-72 origin-(--transform-origin) rounded-[1.25rem] bg-surface-inset p-3 text-sm text-foreground shadow-[0_12px_32px_-12px_rgb(0_0_0/0.28)] transition-[opacity,scale] duration-[180ms] ease-[cubic-bezier(0.23,1,0.32,1)] outline-none data-ending-style:scale-[0.98] data-ending-style:opacity-0 data-ending-style:duration-[120ms] data-instant:transition-none data-starting-style:scale-[0.97] data-starting-style:opacity-0 motion-reduce:scale-100 motion-reduce:transition-none dark:bg-surface-raised dark:shadow-[0_16px_40px_-12px_rgb(0_0_0/0.7)]",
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
