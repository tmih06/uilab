// uilab (https://uilab.tmih06.com) · MIT License
// Copyright (c) 2026 TUFFUI contributors
// Copyright (c) 2026 tmih06
"use client";

import { useLabels } from "@/components/ui/i18n";
import { Check, CircleNotch, Copy } from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import { useEffect, useRef, useState } from "react";
import { Tooltip } from "@/components/ui/tooltip-hint";
import {
  controlHeight,
  disabled as disabledLook,
  press,
  radius,
  solid,
  textSize,
  tint,
  transition,
} from "@/lib/recipes";
import { cn } from "@/lib/utils";

export type ButtonVariant = "primary" | "secondary" | "quiet" | "danger" | "raised";
export type ButtonSize = "xs" | "sm" | "md";

const variants: Record<ButtonVariant, string> = {
  // The primary is a flat neutral pill that inverts the theme: dark in light mode, light in dark mode.
  primary:
    "border border-(--button-edge) bg-(image:--button) bg-origin-border text-(--button-foreground) shadow-(--button-shadow) hover:bg-(image:--button-hover)",
  secondary:
    "bg-(image:--button-secondary) text-foreground hover:bg-(image:--button-secondary-hover)",
  quiet: cn("text-muted-foreground hover:text-foreground", tint.hover),
  danger: cn("text-negative", solid.danger),
  raised: cn("text-foreground", solid.rest, solid.hover),
};

const sizes: Record<ButtonSize, { base: string; icon: string; glyph: string }> = {
  xs: {
    base: cn(controlHeight.xs, "gap-1 px-2", textSize.caption),
    icon: "size-6",
    glyph: "size-3",
  },
  sm: {
    base: cn(controlHeight.sm, "gap-1.5 px-3.5", textSize.body),
    icon: "size-8",
    glyph: "size-3.5",
  },
  md: {
    base: cn(controlHeight.md, "gap-2 px-4 text-sm"),
    icon: "size-9",
    glyph: "size-4",
  },
};

const base = cn(
  "inline-flex shrink-0 items-center justify-center font-medium whitespace-nowrap select-none",
  radius.control,
  transition,
  press,
  disabledLook,
);

/** Class recipe shared by button-like links; keeps anchors and buttons visually identical. */
export function buttonClasses({
  variant = "secondary",
  size = "sm",
  iconOnly = false,
}: {
  variant?: ButtonVariant;
  size?: ButtonSize;
  iconOnly?: boolean;
} = {}) {
  return cn(base, iconOnly ? sizes[size].icon : sizes[size].base, variants[variant]);
}

export type PressableProps = React.ComponentProps<"button"> & {
  /** The press scale. Off for chart marks and rows with a stretched hit area. */
  press?: boolean;
};

/**
 * A button with no shape of its own, for cards, rows, cells and chart marks. It
 * brings the type, transition, press and disabled look; the caller draws it.
 */
export function Pressable({
  press: presses = true,
  type = "button",
  className,
  ...props
}: PressableProps) {
  return (
    <button
      // oxlint-disable-next-line react/button-has-type -- type is destructured with a safe button default
      type={type}
      className={cn(transition, presses && press, disabledLook, className)}
      {...props}
    />
  );
}

export type ToggleButtonProps = PressableProps & {
  pressed: boolean;
  /**
   * `tint` marks what is shown, such as a legend entry; `strong` inverts, for a
   * choice being made.
   */
  variant?: "tint" | "strong";
};

/** A pill that stays pressed. */
export function ToggleButton({
  pressed,
  variant = "tint",
  className,
  ...props
}: ToggleButtonProps) {
  return (
    <Pressable
      aria-pressed={pressed}
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 px-3",
        controlHeight.sm,
        radius.control,
        textSize.body,
        variant === "strong"
          ? pressed
            ? "bg-foreground text-background"
            : cn(solid.rest, solid.hover)
          : pressed
            ? cn("text-foreground", tint.selected)
            : "text-muted-foreground hover:text-foreground",
        className,
      )}
      {...props}
    />
  );
}

export type ButtonProps = React.ComponentProps<"button"> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Leading Phosphor icon. Line glyphs (check, x, arrows) render bold, others filled. */
  icon?: Icon;
  iconWeight?: "fill" | "bold";
  /** Shows a spinner in place of the icon and disables the button. */
  loading?: boolean;
};

export function Button({
  variant = "secondary",
  size = "sm",
  icon: IconComponent,
  iconWeight = "fill",
  loading = false,
  disabled,
  className,
  children,
  type = "button",
  ...props
}: ButtonProps) {
  const glyph = sizes[size].glyph;
  return (
    <button
      // oxlint-disable-next-line react/button-has-type -- type is destructured with a safe button default
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(buttonClasses({ variant, size }), className)}
      {...props}
    >
      {loading ? (
        <Spinner className={glyph} />
      ) : (
        IconComponent && (
          <IconComponent weight={iconWeight} className={glyph} aria-hidden="true" />
        )
      )}
      {children}
    </button>
  );
}

export type IconButtonProps = Omit<ButtonProps, "children" | "icon"> & {
  icon: Icon;
  /** Accessible name; icon buttons have no visible text. */
  label: string;
  /**
   * Show our Tooltip instead of the native `title`. `true` uses `label`; pass a
   * node for richer content (e.g. the label plus a key hint).
   */
  tooltip?: React.ReactNode;
  tooltipSide?: "top" | "bottom";
  tooltipAlign?: "start" | "center" | "end";
};

/**
 * Round, icon-only button. `label` becomes its aria-label, and its native title
 * unless a `tooltip` is given (never both, so hints don't double up).
 */
export function IconButton({
  variant = "quiet",
  size = "sm",
  icon: IconComponent,
  iconWeight = "fill",
  label,
  tooltip,
  tooltipSide = "top",
  tooltipAlign = "center",
  loading = false,
  disabled,
  className,
  type = "button",
  ...props
}: IconButtonProps) {
  const glyph = sizes[size].glyph;
  const button = (
    <button
      // oxlint-disable-next-line react/button-has-type -- type is destructured with a safe button default
      type={type}
      aria-label={label}
      title={tooltip ? undefined : label}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(buttonClasses({ variant, size, iconOnly: true }), className)}
      {...props}
    >
      {loading ? (
        <Spinner className={glyph} />
      ) : (
        <IconComponent weight={iconWeight} className={glyph} aria-hidden="true" />
      )}
    </button>
  );
  if (!tooltip) {
    return button;
  }
  return (
    <Tooltip
      content={tooltip === true ? label : tooltip}
      side={tooltipSide}
      align={tooltipAlign}
    >
      {button}
    </Tooltip>
  );
}

export type CopyButtonLabels = {
  copy: string;
  copyValue: (label: string) => string;
  copied: string;
};

const copyLabels: CopyButtonLabels = {
  copy: "Copy to clipboard",
  copyValue: (label) => `Copy ${label.toLowerCase()}`,
  copied: "Copied",
};

export type CopyButtonProps = {
  value: string;
  /** Visible name of what is copied; without it the button is the icon alone. */
  label?: string;
  labels?: Partial<CopyButtonLabels>;
  className?: string;
};

/** Clipboard button with a brief check confirmation; failures leave it uncopied. */
export function CopyButton({
  value,
  label,
  labels: overrides,
  className,
}: CopyButtonProps) {
  const text = useLabels("action-button", copyLabels, overrides);
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      // Clipboard access can be denied or unavailable; the button stays uncopied.
      return;
    }
    setCopied(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), 1600);
  };

  return (
    <button
      type="button"
      aria-label={copied ? text.copied : label ? text.copyValue(label) : text.copy}
      onClick={() => void copy()}
      className={cn(
        buttonClasses({ variant: label ? "raised" : "quiet", iconOnly: !label }),
        "text-muted-foreground",
        label ? "px-3" : "size-7",
        className,
      )}
    >
      {/* The check enters small and faded while the copy glyph leaves faster on
          the same spot; reduced motion keeps only the fade. */}
      <span className="relative inline-flex size-3.5 shrink-0">
        <Copy
          weight="fill"
          aria-hidden="true"
          className={cn(
            "size-3.5 transition-[opacity,scale] ease-ui-out motion-reduce:scale-100 motion-reduce:transition-opacity",
            copied
              ? "scale-[0.8] opacity-0 duration-100"
              : "scale-100 opacity-100 duration-[180ms]",
          )}
        />
        <Check
          weight="bold"
          aria-hidden="true"
          className={cn(
            "absolute inset-0 size-3.5 text-positive transition-[opacity,scale] ease-ui-out motion-reduce:scale-100 motion-reduce:transition-opacity",
            copied
              ? "scale-100 opacity-100 duration-[180ms]"
              : "scale-[0.8] opacity-0 duration-100",
          )}
        />
      </span>
      {label}
      <span className="sr-only" aria-live="polite">
        {copied ? text.copied : ""}
      </span>
    </button>
  );
}

function Spinner({ className }: { className?: string }) {
  return (
    <CircleNotch
      weight="bold"
      aria-hidden="true"
      className={cn("animate-spin motion-reduce:animate-none", className)}
    />
  );
}
