// uilab (https://uilab.tmih06.com) · MIT License
// Copyright (c) 2026 TUFFUI contributors
// Copyright (c) 2026 tmih06
import {
  CheckCircle,
  Clock,
  Info,
  Warning,
  WarningCircle,
  XCircle,
} from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import { useId } from "react";
import { cn } from "@/lib/utils";

export type StatusTone = "neutral" | "brand" | "positive" | "negative" | "warning";

const tones: Record<StatusTone, string> = {
  neutral: "bg-foreground/[0.07] text-muted-foreground",
  brand: "bg-brand/15 text-brand",
  positive: "bg-positive/15 text-positive",
  negative: "bg-negative/15 text-negative",
  warning: "bg-warning/15 text-warning",
};

const sizes = {
  sm: { pill: "h-5 gap-1 px-2 text-[0.6875rem]", gap: "gap-1", icon: "size-3" },
  md: { pill: "h-6 gap-1.5 px-2.5 text-xs", gap: "gap-1.5", icon: "size-3.5" },
} as const;

const CIRCLE = <circle cx="8" cy="8" r="8" />;
const TRIANGLE = (
  <path d="M8 1.1c.55 0 1.03.29 1.3.76l6.03 10.72c.55.98-.16 2.2-1.3 2.2H1.97c-1.14 0-1.85-1.22-1.3-2.2L6.7 1.86c.27-.47.75-.76 1.3-.76Z" />
);
const BANG = (y: number) => (
  <>
    <path d={`M8 ${y}v3`} />
    <circle cx="8" cy={y + 5.7} r="0.45" fill="black" />
  </>
);

/**
 * Filled status glyphs with heavier cut-out lines than Phosphor's fill weight,
 * so the check, cross and "!" stay legible at pill sizes.
 */
const glyphs = new Map<Icon, { shape: React.ReactNode; mark: React.ReactNode }>([
  [CheckCircle, { shape: CIRCLE, mark: <path d="M4.9 8.3 7 10.3l4.1-4.5" /> }],
  [XCircle, { shape: CIRCLE, mark: <path d="m5.6 5.6 4.8 4.8m0-4.8-4.8 4.8" /> }],
  [Warning, { shape: TRIANGLE, mark: BANG(5.2) }],
  [WarningCircle, { shape: CIRCLE, mark: BANG(4.2) }],
  [
    Info,
    {
      shape: CIRCLE,
      mark: (
        <>
          <circle cx="8" cy="4.9" r="0.45" fill="black" />
          <path d="M8 7.6v3.6" />
        </>
      ),
    },
  ],
  [Clock, { shape: CIRCLE, mark: <path d="M8 4.3v3.9l2.5 1.5" /> }],
]);

function Glyph({
  glyph,
  className,
}: {
  glyph: { shape: React.ReactNode; mark: React.ReactNode };
  className: string;
}) {
  const id = useId();
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" className={cn("shrink-0", className)}>
      <mask id={id}>
        <rect width="16" height="16" fill="white" />
        <g
          fill="none"
          stroke="black"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          {glyph.mark}
        </g>
      </mask>
      <g fill="currentColor" mask={`url(#${id})`}>
        {glyph.shape}
      </g>
    </svg>
  );
}

export type StatusPillProps = React.ComponentProps<"span"> & {
  tone?: StatusTone;
  size?: keyof typeof sizes;
  /** Optional icon before the text. The text always stays, so tone is never the only signal. */
  icon?: Icon;
  iconWeight?: "fill" | "bold";
  /** Mono/tabular text for identifiers and counts. */
  mono?: boolean;
};

export function StatusPill({
  tone = "neutral",
  size = "md",
  icon: IconComponent,
  iconWeight = "fill",
  mono = false,
  className,
  children,
  ...props
}: StatusPillProps) {
  const glyph =
    IconComponent && iconWeight === "fill" ? glyphs.get(IconComponent) : undefined;
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center rounded-full font-medium whitespace-nowrap",
        sizes[size].pill,
        tones[tone],
        mono && "font-mono tabular-nums",
        className,
      )}
      {...props}
    >
      {glyph ? (
        <Glyph glyph={glyph} className={sizes[size].icon} />
      ) : IconComponent ? (
        <IconComponent
          weight={iconWeight}
          className={sizes[size].icon}
          aria-hidden="true"
        />
      ) : null}
      {/* Isolated so "200 OK" keeps its order inside RTL text; flex keeps the gap
          between a number and the words after it. */}
      <bdi className={cn("inline-flex items-center", sizes[size].gap)}>{children}</bdi>
    </span>
  );
}

/** Stable 0–359 hue per string, so a given tag is always the same colour. */
function hue(value: string) {
  let result = 0;
  for (const char of value) {
    result = (result * 31 + char.charCodeAt(0)) % 360;
  }
  return result;
}

const hueTagSizes = {
  sm: "h-5 gap-1 px-2 text-[0.6875rem] leading-none",
  md: "h-6 gap-1 px-2.5 text-[0.75rem] leading-none",
} as const;

export type HueTagProps = React.ComponentProps<"span"> & {
  /** String the colour is derived from; defaults to the text content when possible. */
  seed?: string;
  /** Reuse tiers and categories use the stronger tint. */
  strong?: boolean;
  size?: keyof typeof hueTagSizes;
};

/** Hue-tinted tag chip: colour identifies the tag, not a status. */
export function HueTag({
  seed,
  strong = false,
  size = "md",
  className,
  style,
  children,
  ...props
}: HueTagProps) {
  const key =
    seed ??
    (typeof children === "string" || typeof children === "number"
      ? String(children).replace(/^#/, "")
      : "tag");
  return (
    <span
      data-strong={strong || undefined}
      className={cn(
        "inline-flex shrink-0 items-center rounded-full font-medium whitespace-nowrap",
        hueTagSizes[size],
        "bg-[oklch(0.93_0.05_var(--h))] text-[oklch(0.42_0.15_var(--h))]",
        "data-strong:bg-[oklch(0.88_0.08_var(--h))] data-strong:text-[oklch(0.35_0.16_var(--h))]",
        "dark:bg-[oklch(0.72_0.14_var(--h)/0.16)] dark:text-[oklch(0.82_0.12_var(--h))]",
        "dark:data-strong:bg-[oklch(0.72_0.14_var(--h)/0.26)] dark:data-strong:text-[oklch(0.9_0.1_var(--h))]",
        className,
      )}
      style={{ "--h": hue(key), ...style } as React.CSSProperties}
      {...props}
    >
      {children}
    </span>
  );
}

/**
 * Small mono chip for identifiers: transports, models, branches, file types.
 * `dir="auto"` keeps a Latin identifier like `.tsx` in order inside RTL text.
 */
export function Tag({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      dir="auto"
      className={cn(
        "inline-flex h-5 shrink-0 items-center rounded-md bg-foreground/[0.06] px-1.5 font-mono text-[0.6875rem] text-muted-foreground",
        className,
      )}
      {...props}
    />
  );
}
