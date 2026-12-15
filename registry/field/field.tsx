// uilab (https://uilab.tmih06.com) · MIT License
// Copyright (c) 2026 TUFFUI contributors
// Copyright (c) 2026 tmih06
"use client";

import { useId } from "react";
import {
  controlHeight,
  disabled,
  radius,
  solid,
  textSize,
  transition,
  scrolling,
} from "@/lib/recipes";
import { cn } from "@/lib/utils";

export type FieldProps = {
  label?: React.ReactNode;
  description?: React.ReactNode;
  /** Error text; marks the control invalid and is announced with it. */
  error?: React.ReactNode;
  className?: string;
};

/** Spread these on the control so the label and messages belong to it. */
export type FieldIds = {
  id: string;
  "aria-describedby"?: string;
  "aria-invalid"?: "true";
};

/** Label, description and error around any control. */
export function Field({
  label,
  description,
  error,
  className,
  children,
}: FieldProps & { children: (ids: FieldIds) => React.ReactNode }) {
  const id = useId();
  const descriptionId = description ? `${id}-description` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      {label && (
        <label htmlFor={id} className={cn("px-1 font-medium", textSize.body)}>
          {label}
        </label>
      )}
      {children({
        id,
        "aria-describedby":
          [descriptionId, errorId].filter(Boolean).join(" ") || undefined,
        "aria-invalid": error ? "true" : undefined,
      })}
      {description && !error && (
        <p id={descriptionId} className={cn("px-1 text-muted-foreground", textSize.meta)}>
          {description}
        </p>
      )}
      {error && (
        <p id={errorId} className={cn("px-1 text-negative", textSize.meta)}>
          {error}
        </p>
      )}
    </div>
  );
}

export type FieldSize = "sm" | "md";

/**
 * The look of anything field-shaped: an input, a select or date trigger, a
 * search button. `multiline` is for a text area.
 */
export function fieldClasses({
  size = "md",
  multiline = false,
}: { size?: FieldSize; multiline?: boolean } = {}) {
  return cn(
    "w-full text-start text-sm text-foreground outline-none placeholder:text-muted-foreground",
    multiline
      ? cn(radius.row, scrolling.y, "px-3.5 py-2.5 leading-relaxed")
      : cn(radius.control, controlHeight[size], "px-3.5"),
    solid.rest,
    solid.hover,
    solid.focus,
    solid.invalid,
    transition,
    disabled,
  );
}

export type FieldTriggerProps = React.ComponentProps<"button"> & {
  size?: FieldSize;
  /** Leading glyph, such as a magnifier or calendar. */
  icon?: React.ReactNode;
  /** End side: a caret or key hint. */
  trailing?: React.ReactNode;
  /** Mutes the text, for a placeholder. */
  empty?: boolean;
  /** Extra classes for the label span, like hiding it on small screens. */
  labelClassName?: string;
};

/** A button shaped like a field, for controls that open something. */
export function FieldTrigger({
  size = "md",
  icon,
  trailing,
  empty = false,
  labelClassName,
  className,
  children,
  type = "button",
  ...props
}: FieldTriggerProps) {
  return (
    <button
      // oxlint-disable-next-line react/button-has-type -- type is destructured with a safe button default
      type={type}
      className={cn(
        fieldClasses({ size }),
        "flex items-center gap-2 select-none",
        trailing && "pe-1.5",
        empty && "text-muted-foreground",
        className,
      )}
      {...props}
    >
      {icon}
      <span className={cn("min-w-0 flex-1 truncate", labelClassName)}>{children}</span>
      {trailing}
    </button>
  );
}
