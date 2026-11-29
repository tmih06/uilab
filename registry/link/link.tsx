// uilab (https://uilab.tmih06.com) · MIT License
// Copyright (c) 2026 TUFFUI contributors
// Copyright (c) 2026 tmih06
import { ArrowLeft, ArrowRight } from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import { buttonClasses } from "@/components/ui/action-button";
import type { ButtonSize, ButtonVariant } from "@/components/ui/action-button";
import { shellFrame } from "@/components/ui/surface";
import { cn } from "@/lib/utils";

type AnchorProps = React.ComponentProps<"a"> & { href: string };

function externalProps(external?: boolean) {
  return external ? { target: "_blank", rel: "noreferrer" } : {};
}

/** Inline text navigation link. */
export function TextLink({
  external,
  className,
  ...props
}: AnchorProps & { external?: boolean }) {
  return (
    <a
      className={cn(
        "text-muted-foreground transition-colors hover:text-foreground",
        className,
      )}
      {...externalProps(external)}
      {...props}
    >
      {props.children}
    </a>
  );
}

/** Button-styled anchor. */
export function ButtonLink({
  variant = "secondary",
  size = "sm",
  icon: IconComponent,
  iconWeight = "fill",
  external,
  className,
  children,
  ...props
}: AnchorProps & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: Icon;
  iconWeight?: "fill" | "bold";
  external?: boolean;
}) {
  return (
    <a
      className={cn(buttonClasses({ variant, size }), className)}
      {...externalProps(external)}
      {...props}
    >
      {IconComponent && (
        <IconComponent
          weight={iconWeight}
          className={size === "sm" ? "size-3.5" : "size-4"}
          aria-hidden="true"
        />
      )}
      {children}
    </a>
  );
}

/** Round icon-only anchor with an accessible label. */
export function IconLink({
  icon: IconComponent,
  label,
  variant = "quiet",
  size = "sm",
  iconWeight = "fill",
  external,
  className,
  ...props
}: AnchorProps & {
  icon: Icon;
  label: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  iconWeight?: "fill" | "bold";
  external?: boolean;
}) {
  return (
    <a
      aria-label={label}
      title={label}
      className={cn(buttonClasses({ variant, size, iconOnly: true }), className)}
      {...externalProps(external)}
      {...props}
    >
      <IconComponent
        weight={iconWeight}
        className={size === "sm" ? "size-3.5" : "size-4"}
        aria-hidden="true"
      />
    </a>
  );
}

/** Interactive surface link for larger destinations. */
export function LinkCard({ className, children, ...props }: AnchorProps) {
  return (
    <a
      className={cn(
        shellFrame,
        "group flex flex-col gap-1 transition-[background-color,scale] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.99] [@media(hover:hover)_and_(pointer:fine)]:hover:bg-[color-mix(in_oklab,var(--surface),var(--foreground)_5%)]",
        className,
      )}
      {...props}
    >
      {children}
    </a>
  );
}

export type PagerLink = { href: string; name: string };

function PagerCard({ link, direction }: { link: PagerLink; direction: "prev" | "next" }) {
  const next = direction === "next";
  const IconComponent = next ? ArrowRight : ArrowLeft;
  return (
    <LinkCard
      href={link.href}
      rel={next ? "next" : "prev"}
      className={cn("px-5 py-4", next && "sm:col-start-2 sm:items-end sm:text-right")}
    >
      <span className="flex items-center gap-1 text-[0.8125rem] text-muted-foreground">
        {!next && <IconComponent weight="bold" className="size-3" aria-hidden="true" />}
        {next ? "Next" : "Previous"}
        {next && <IconComponent weight="bold" className="size-3" aria-hidden="true" />}
      </span>
      <span className="font-medium">{link.name}</span>
    </LinkCard>
  );
}

/** Previous/next article navigation as two linked cards. */
export function Pager({
  prev,
  next,
  className,
}: {
  prev?: PagerLink;
  next?: PagerLink;
  className?: string;
}) {
  return (
    <nav aria-label="Pagination" className={cn("grid gap-3 sm:grid-cols-2", className)}>
      {prev ? <PagerCard link={prev} direction="prev" /> : <span />}
      {next && <PagerCard link={next} direction="next" />}
    </nav>
  );
}
