// uilab (https://uilab.tmih06.com) · MIT License
// Copyright (c) 2026 TUFFUI contributors
// Copyright (c) 2026 tmih06
import { ArrowLeft, ArrowRight } from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import { IconTile, shellFrame } from "@/components/ui/surface";
import { cn } from "@/lib/utils";

export type LinkVariant = "primary" | "secondary" | "quiet" | "danger" | "raised";
export type LinkSize = "sm" | "md";
export type LinkIconWeight = "fill" | "bold";

/* Same visual recipe as action-button; anchors need anchor semantics, not a button. */
const variants: Record<LinkVariant, string> = {
  // The silver primary is the one place a hairline edge and a drop shadow are allowed.
  primary:
    "border border-(--button-edge) bg-(image:--button) bg-origin-border text-(--button-foreground) shadow-(--button-shadow) hover:bg-(image:--button-hover)",
  secondary:
    "bg-(image:--button-secondary) text-foreground hover:bg-(image:--button-secondary-hover)",
  quiet: "text-muted-foreground hover:bg-foreground/[0.06] hover:text-foreground",
  danger: "bg-negative/15 text-negative hover:bg-negative/25",
  raised: "bg-surface-raised text-foreground hover:bg-foreground/[0.08]",
};

const sizes: Record<LinkSize, { base: string; icon: string; glyph: string }> = {
  sm: { base: "h-8 gap-1.5 px-3.5 text-[0.8125rem]", icon: "size-8", glyph: "size-3.5" },
  md: { base: "h-9 gap-2 px-4 text-sm", icon: "size-9", glyph: "size-4" },
};

const base =
  "inline-flex shrink-0 items-center justify-center rounded-full font-medium whitespace-nowrap transition-[background-color,color,scale,opacity] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] select-none active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-40";

export type LinkAnchorProps = Omit<React.ComponentProps<"a">, "href"> & {
  href: string;
  /** Open in a new tab with `target="_blank"` and `rel="noreferrer"`. */
  external?: boolean;
  /** Remove navigation while keeping the link visible. */
  disabled?: boolean;
};

function withNoReferrer(rel: string | undefined) {
  const tokens = new Set((rel ?? "").split(/\s+/).filter(Boolean));
  tokens.add("noreferrer");
  return [...tokens].join(" ");
}

/** Shared anchor behaviour: external convenience and inert disabled links. */
function Anchor({
  external,
  disabled = false,
  href,
  target,
  rel,
  tabIndex,
  className,
  children,
  ...props
}: LinkAnchorProps) {
  const newTab = external || target === "_blank";
  return (
    <a
      {...props}
      href={disabled ? undefined : href}
      target={external ? (target ?? "_blank") : target}
      rel={newTab ? withNoReferrer(rel) : rel}
      aria-disabled={disabled || undefined}
      tabIndex={disabled ? -1 : tabIndex}
      className={cn(className, disabled && "pointer-events-none opacity-40")}
    >
      {children}
    </a>
  );
}

export type TextLinkProps = LinkAnchorProps;

/** Inline navigation link: quiet in running text, foreground on hover. */
export function TextLink({ className, ...props }: TextLinkProps) {
  return (
    <Anchor
      {...props}
      className={cn(
        "text-muted-foreground transition-colors hover:text-foreground",
        className,
      )}
    />
  );
}

export type ButtonLinkProps = LinkAnchorProps & {
  variant?: LinkVariant;
  size?: LinkSize;
  /** Leading Phosphor icon. Line glyphs (check, x, arrows) render bold. */
  icon?: Icon;
  iconWeight?: LinkIconWeight;
};

/** Anchor with the same shape, sizes and visual variants as `Button`. */
export function ButtonLink({
  variant = "secondary",
  size = "sm",
  icon: IconComponent,
  iconWeight = "fill",
  className,
  children,
  ...props
}: ButtonLinkProps) {
  return (
    <Anchor
      {...props}
      className={cn(base, sizes[size].base, variants[variant], className)}
    >
      {IconComponent && (
        <IconComponent
          weight={iconWeight}
          className={sizes[size].glyph}
          aria-hidden="true"
        />
      )}
      {children}
    </Anchor>
  );
}

export type IconLinkProps = Omit<LinkAnchorProps, "children" | "aria-label"> & {
  icon: Icon;
  /** Accessible name; icon links have no visible text. */
  label: string;
  variant?: LinkVariant;
  size?: LinkSize;
  iconWeight?: LinkIconWeight;
};

/** Round, icon-only anchor. `label` becomes its aria-label and native title. */
export function IconLink({
  icon: IconComponent,
  label,
  variant = "quiet",
  size = "sm",
  iconWeight = "fill",
  title,
  className,
  ...props
}: IconLinkProps) {
  return (
    <Anchor
      {...props}
      aria-label={label}
      title={title ?? label}
      className={cn(base, sizes[size].icon, variants[variant], className)}
    >
      <IconComponent
        weight={iconWeight}
        className={sizes[size].glyph}
        aria-hidden="true"
      />
    </Anchor>
  );
}

export type LinkCardProps = LinkAnchorProps & {
  meta?: React.ReactNode;
  title?: React.ReactNode;
  description?: React.ReactNode;
  /** Leading icon in a tinted tile. */
  icon?: Icon;
  iconWeight?: LinkIconWeight;
  /** End-side content, such as an arrow or metadata. */
  aside?: React.ReactNode;
};

/**
 * Interactive surface card for a larger destination. Pass `children` for a
 * custom layout; structured props render before them when both are present.
 */
export function LinkCard({
  meta,
  title,
  description,
  icon: IconComponent,
  iconWeight = "fill",
  aside,
  className,
  children,
  ...props
}: LinkCardProps) {
  const structured =
    meta !== undefined ||
    title !== undefined ||
    description !== undefined ||
    IconComponent ||
    aside !== undefined;
  return (
    <Anchor
      {...props}
      className={cn(
        shellFrame,
        "group flex flex-col gap-1 px-5 py-4 transition-[background-color,scale] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.99] motion-reduce:active:scale-100 [@media(hover:hover)_and_(pointer:fine)]:hover:bg-[color-mix(in_oklab,var(--surface),var(--foreground)_5%)]",
        className,
      )}
    >
      {structured && (
        <div className="flex min-w-0 items-center gap-3">
          {IconComponent && (
            <IconTile>
              <IconComponent weight={iconWeight} className="size-4" aria-hidden="true" />
            </IconTile>
          )}
          {(meta !== undefined || title !== undefined || description !== undefined) && (
            <div className="min-w-0 flex-1">
              {meta !== undefined && (
                <div className="text-xs text-muted-foreground">{meta}</div>
              )}
              {title !== undefined && (
                <div className="truncate text-[0.9375rem] font-medium">{title}</div>
              )}
              {description !== undefined && (
                <div className="line-clamp-2 text-[0.8125rem] text-muted-foreground">
                  {description}
                </div>
              )}
            </div>
          )}
          {aside !== undefined && (
            <div className="shrink-0 text-muted-foreground">{aside}</div>
          )}
        </div>
      )}
      {children}
    </Anchor>
  );
}

export type PagerLink = Omit<LinkAnchorProps, "children" | "name"> & {
  href: string;
  name: React.ReactNode;
};

export type PagerLabels = {
  /** Accessible name of the navigation landmark. */
  pagination: string;
  previous: string;
  next: string;
};

const defaultPagerLabels: PagerLabels = {
  pagination: "Pagination",
  previous: "Previous",
  next: "Next",
};

function PagerCard({
  link,
  direction,
  labels,
}: {
  link: PagerLink;
  direction: "prev" | "next";
  labels: PagerLabels;
}) {
  const isNext = direction === "next";
  const IconComponent = isNext ? ArrowRight : ArrowLeft;
  const { name, className, ...anchorProps } = link;
  return (
    <LinkCard
      {...anchorProps}
      rel={anchorProps.rel ?? (isNext ? "next" : "prev")}
      className={cn(isNext && "sm:col-start-2 sm:items-end sm:text-right", className)}
    >
      <span className="flex items-center gap-1 text-[0.8125rem] text-muted-foreground">
        {!isNext && (
          <IconComponent
            weight="bold"
            className="size-3 rtl:-scale-x-100"
            aria-hidden="true"
          />
        )}
        {isNext ? labels.next : labels.previous}
        {isNext && (
          <IconComponent
            weight="bold"
            className="size-3 rtl:-scale-x-100"
            aria-hidden="true"
          />
        )}
      </span>
      <span className="font-medium">{name}</span>
    </LinkCard>
  );
}

export type PagerProps = {
  prev?: PagerLink;
  next?: PagerLink;
  /** UI strings, for translating. */
  labels?: Partial<PagerLabels>;
  className?: string;
};

/** Previous/next navigation as a responsive pair of surface-card links. */
export function Pager({ prev, next, labels: labelOverrides, className }: PagerProps) {
  if (!prev && !next) {
    return null;
  }
  // react-doctor-disable-next-line react-doctor/no-spread-props-over-defaults-clobbers-with-undefined
  const labels = { ...defaultPagerLabels, ...labelOverrides };
  return (
    <nav
      aria-label={labels.pagination}
      className={cn("mt-20 grid gap-3 sm:grid-cols-2", className)}
    >
      {prev ? <PagerCard link={prev} direction="prev" labels={labels} /> : <span />}
      {next && <PagerCard link={next} direction="next" labels={labels} />}
    </nav>
  );
}
