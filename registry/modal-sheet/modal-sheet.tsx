// uilab (https://uilab.tmih06.com) · MIT License
// Copyright (c) 2026 TUFFUI contributors
// Copyright (c) 2026 tmih06
"use client";

import { useLabels } from "@/components/ui/i18n";
import { X } from "@phosphor-icons/react";
import {
  Dialog as UiDialog,
  DialogBackdrop as UiDialogBackdrop,
  DialogClose as UiDialogClose,
  DialogContent as UiDialogContent,
  DialogDescription as UiDialogDescription,
  DialogTitle as UiDialogTitle,
  DialogTrigger as UiDialogTrigger,
} from "@ui-sdk/react/dialog";
import { isValidElement } from "react";
import { IconButton } from "@/components/ui/action-button";
import { cn } from "@/lib/utils";

/**
 * Composable dialog parts for overlays whose content is not a standard modal or
 * sheet. They keep ui-sdk's focus and dismissal behaviour inside the primitive;
 * layout classes belong on `DialogPopup` at the use site.
 */
export const DialogRoot = UiDialog;
export const DialogTrigger = UiDialogTrigger;
export const DialogTitle = UiDialogTitle;
export const DialogDescription = UiDialogDescription;

export function DialogBackdrop({
  className,
  ...props
}: React.ComponentProps<typeof UiDialogBackdrop>) {
  return (
    <UiDialogBackdrop
      className={cn(
        "fixed inset-0 z-50 bg-black/40 transition-opacity duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] data-ending-style:opacity-0 data-ending-style:duration-150 data-starting-style:opacity-0 motion-reduce:transition-none dark:bg-black/60",
        className,
      )}
      {...props}
    />
  );
}

/** Bare top-layer dialog content: position and compose it for the overlay at hand. */
export function DialogPopup({
  className,
  ...props
}: React.ComponentProps<typeof UiDialogContent>) {
  return (
    <UiDialogContent className={cn("fixed z-50 outline-none", className)} {...props} />
  );
}

type OverlayProps = {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Optional element that opens it; otherwise control `open` yourself. */
  trigger?: React.ReactElement;
  title: React.ReactNode;
  description?: React.ReactNode;
  children?: React.ReactNode;
  /** Actions row, usually Buttons. Sits at the bottom, end-aligned. */
  footer?: React.ReactNode;
  /** UI strings, for translating. */
  labels?: Partial<ModalLabels>;
  className?: string;
  /** Extra layout classes for the built-in header row. */
  headerClassName?: string;
  /** Extra layout classes for the built-in scrolling/content panel. */
  contentClassName?: string;
  /** Extra classes for the backdrop. */
  backdropClassName?: string;
};

export type ModalLabels = {
  close: string;
};

const defaultLabels: ModalLabels = { close: "Close" };

const surface =
  "bg-surface text-foreground shadow-[0_24px_64px_-16px_rgb(0_0_0/0.35)] outline-none dark:shadow-[0_24px_64px_-16px_rgb(0_0_0/0.8)]";

function Header({
  title,
  description,
  labels,
  className,
}: Pick<OverlayProps, "title" | "description" | "labels"> & { className?: string }) {
  const text = useLabels("modal-sheet", defaultLabels, labels);
  return (
    <div className={cn("flex items-start gap-3 ps-2.5 pe-1 pt-1.5 pb-3", className)}>
      <div className="min-w-0 flex-1 pt-1">
        <UiDialogTitle className="text-[0.9375rem] font-medium">{title}</UiDialogTitle>
        {description ? (
          <UiDialogDescription className="mt-0.5 text-[0.8125rem] text-muted-foreground">
            {description}
          </UiDialogDescription>
        ) : (
          <UiDialogDescription className="sr-only">{title}</UiDialogDescription>
        )}
      </div>
      <DialogClose asChild className="-m-1">
        <IconButton icon={X} iconWeight="bold" label={text.close} />
      </DialogClose>
    </div>
  );
}

function Footer({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-end gap-2 px-1.5 pt-3 pb-1.5">
      {children}
    </div>
  );
}

const sizes = { sm: "max-w-sm", md: "max-w-md", lg: "max-w-xl" } as const;

export type DialogProps = OverlayProps & { size?: keyof typeof sizes };

/** Centered modal. Focus is trapped, the page doesn't scroll, Esc and the backdrop close it. */
export function Dialog({
  open,
  onOpenChange,
  trigger,
  title,
  description,
  children,
  footer,
  size = "md",
  labels,
  className,
  headerClassName,
  contentClassName,
  backdropClassName,
}: DialogProps) {
  return (
    <UiDialog open={open} onOpenChange={onOpenChange}>
      {trigger && <UiDialogTrigger render={trigger} />}
      <DialogBackdrop className={backdropClassName} />
      <UiDialogContent
        className={cn(
          surface,
          "fixed inset-0 z-50 m-auto h-fit max-h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] overflow-y-auto rounded-[1.375rem] p-1.5 transition-[opacity,scale] duration-[220ms] ease-[cubic-bezier(0.23,1,0.32,1)] data-ending-style:scale-[0.98] data-ending-style:opacity-0 data-ending-style:duration-150 data-starting-style:scale-[0.96] data-starting-style:opacity-0 motion-reduce:scale-100 motion-reduce:transition-none",
          sizes[size],
          className,
        )}
      >
        <Header
          title={title}
          description={description}
          labels={labels}
          className={headerClassName}
        />
        {children && (
          <div
            className={cn("rounded-2xl bg-surface-inset p-4 text-sm", contentClassName)}
          >
            {children}
          </div>
        )}
        {footer && <Footer>{footer}</Footer>}
      </UiDialogContent>
    </UiDialog>
  );
}

const sheetSides = {
  left: {
    className: "inset-y-2 left-2 w-[min(22rem,calc(100vw-1rem))]",
    hidden:
      "data-ending-style:-translate-x-[105%] data-starting-style:-translate-x-[105%]",
  },
  right: {
    className: "inset-y-2 right-2 w-[min(24rem,calc(100vw-1rem))]",
    hidden: "data-ending-style:translate-x-[105%] data-starting-style:translate-x-[105%]",
  },
  start: {
    className: "inset-y-2 start-2 w-[min(22rem,calc(100vw-1rem))]",
    hidden:
      "data-ending-style:-translate-x-[105%] data-starting-style:-translate-x-[105%] rtl:data-ending-style:translate-x-[105%] rtl:data-starting-style:translate-x-[105%]",
  },
  end: {
    className: "inset-y-2 end-2 w-[min(24rem,calc(100vw-1rem))]",
    hidden:
      "data-ending-style:translate-x-[105%] data-starting-style:translate-x-[105%] rtl:data-ending-style:-translate-x-[105%] rtl:data-starting-style:-translate-x-[105%]",
  },
  bottom: {
    className: "inset-x-2 bottom-2 max-h-[85vh]",
    hidden: "data-ending-style:translate-y-[105%] data-starting-style:translate-y-[105%]",
  },
} as const;

export type SheetProps = OverlayProps & { side?: keyof typeof sheetSides };

/** Panel that slides in from an edge — chat history on mobile, settings, details. */
export function Sheet({
  open,
  onOpenChange,
  trigger,
  title,
  description,
  children,
  footer,
  side = "start",
  labels,
  className,
  headerClassName,
  contentClassName,
  backdropClassName,
}: SheetProps) {
  const edge = sheetSides[side];
  return (
    <UiDialog open={open} onOpenChange={onOpenChange}>
      {trigger && <UiDialogTrigger render={trigger} />}
      <DialogBackdrop className={backdropClassName} />
      <UiDialogContent
        className={cn(
          surface,
          "fixed z-50 flex flex-col rounded-[1.375rem] p-1.5 transition-[translate,opacity] duration-[400ms] ease-[cubic-bezier(0.32,0.72,0,1)] data-ending-style:duration-[220ms] motion-reduce:translate-none motion-reduce:transition-opacity",
          edge.className,
          edge.hidden,
          className,
        )}
      >
        <Header
          title={title}
          description={description}
          labels={labels}
          className={headerClassName}
        />
        {children && (
          <div
            className={cn(
              "min-h-0 flex-1 overflow-y-auto rounded-2xl bg-surface-inset p-2 text-sm",
              contentClassName,
            )}
          >
            {children}
          </div>
        )}
        {footer && <Footer>{footer}</Footer>}
      </UiDialogContent>
    </UiDialog>
  );
}

/** Closes the dialog or sheet it's inside of, e.g. around a Cancel button. */
export function DialogClose({
  asChild,
  children,
  render,
  ...props
}: React.ComponentProps<typeof UiDialogClose> & { asChild?: boolean }) {
  const child = asChild && isValidElement(children) ? children : undefined;
  return (
    <UiDialogClose render={child ?? render} {...props}>
      {asChild ? undefined : children}
    </UiDialogClose>
  );
}
