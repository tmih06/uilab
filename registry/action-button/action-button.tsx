// uilab (https://uilab.tmih06.com) · MIT License
// Copyright (c) 2026 TUFFUI contributors
// Copyright (c) 2026 tmih06
"use client";

import { useLabels } from "@/components/ui/i18n";
import { Check, CircleNotch, Copy } from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import { useEffect, useRef, useState } from "react";
import { Tooltip } from "@/components/ui/tooltip-hint";
import { cn } from "@/lib/utils";

export type ButtonVariant = "primary" | "secondary" | "quiet" | "danger" | "raised";
export type ButtonSize = "sm" | "md";

const variants: Record<ButtonVariant, string> = {
  // The silver primary is the one place a hairline edge and a drop shadow are allowed.
  primary:
    "border border-(--button-edge) bg-(image:--button) bg-origin-border text-(--button-foreground) shadow-(--button-shadow) hover:bg-(image:--button-hover)",
  secondary:
    "bg-(image:--button-secondary) text-foreground hover:bg-(image:--button-secondary-hover)",
  quiet: "text-muted-foreground hover:bg-foreground/[0.06] hover:text-foreground",
  danger: "bg-negative/15 text-negative hover:bg-negative/25",
  raised:
    "bg-surface-raised text-foreground hover:bg-[color-mix(in_oklab,var(--surface-raised),var(--foreground)_7%)]",
};

const sizes: Record<ButtonSize, { base: string; icon: string; glyph: string }> = {
  sm: { base: "h-8 gap-1.5 px-3.5 text-[0.8125rem]", icon: "size-8", glyph: "size-3.5" },
  md: { base: "h-9 gap-2 px-4 text-sm", icon: "size-9", glyph: "size-4" },
};

const base =
  "inline-flex shrink-0 items-center justify-center rounded-full font-medium whitespace-nowrap transition-[background-color,color,scale,opacity] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] select-none active:scale-[0.97] disabled:pointer-events-none disabled:opacity-40";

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
        "inline-flex shrink-0 items-center justify-center rounded-full text-muted-foreground transition-[color,background-color,scale] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] select-none hover:bg-foreground/[0.07] hover:text-foreground active:scale-[0.97]",
        label
          ? "h-8 gap-1.5 bg-foreground/[0.05] px-3 text-[0.8125rem] font-medium"
          : "size-7",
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
            "size-3.5 transition-[opacity,scale] ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:scale-100 motion-reduce:transition-opacity",
            copied
              ? "scale-[0.8] opacity-0 duration-100"
              : "scale-100 opacity-100 duration-[180ms]",
          )}
        />
        <Check
          weight="bold"
          aria-hidden="true"
          className={cn(
            "absolute inset-0 size-3.5 text-positive transition-[opacity,scale] ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:scale-100 motion-reduce:transition-opacity",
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
