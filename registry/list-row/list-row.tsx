// uilab (https://uilab.tmih06.com) · MIT License
// Copyright (c) 2026 TUFFUI contributors
// Copyright (c) 2026 tmih06
"use client";

import type { Icon } from "@phosphor-icons/react";
import { radius, textSize, tint, transition } from "@/lib/recipes";
import { cn } from "@/lib/utils";

export type ListRowShape = "row" | "pill";

/**
 * The look of anything picked from a list: menu items, navigation links, table
 * of contents entries. Rows sit inside a surface, so their states are tints.
 * Put it on a link, a button or a ui-sdk item, whose highlight and selection
 * attributes it already styles.
 *
 * `item` is for a choice in a menu or select: full-strength text, and a
 * highlight that follows the keyboard at once.
 */
export function listRowClasses({
  shape = "row",
  current = false,
  item = false,
}: { shape?: ListRowShape; current?: boolean; item?: boolean } = {}) {
  return cn(
    "flex w-full min-w-0 items-center gap-2.5 text-start select-none",
    shape === "pill" ? cn(radius.control, "px-3 py-1") : cn(radius.row, "px-2.5 py-1.5"),
    textSize.body,
    tint.states,
    item
      ? "relative cursor-default text-foreground outline-none"
      : cn(
          transition,
          current
            ? cn("text-foreground", tint.selected)
            : cn("text-muted-foreground hover:text-foreground", tint.hover),
        ),
  );
}

type Shared = {
  shape?: ListRowShape;
  /** Marks the row for where the reader is. */
  current?: boolean;
  /** Leading Phosphor icon. */
  icon?: Icon;
  /** End side: a count, a shortcut or a badge. */
  trailing?: React.ReactNode;
};

export type ListRowProps = Shared &
  (
    | (React.ComponentProps<"a"> & { href: string })
    | (React.ComponentProps<"button"> & { href?: undefined })
  );

/** One row: a link when it has an `href`, a button otherwise. */
export function ListRow({
  shape,
  current,
  icon: IconComponent,
  trailing,
  className,
  children,
  ...props
}: ListRowProps) {
  const classes = cn(listRowClasses({ shape, current }), className);
  const content = (
    <>
      {IconComponent && (
        <IconComponent weight="fill" aria-hidden="true" className="size-4 shrink-0" />
      )}
      <span className="min-w-0 flex-1 truncate">{children}</span>
      {trailing}
    </>
  );
  return props.href === undefined ? (
    <button
      type="button"
      aria-current={current || undefined}
      className={classes}
      {...props}
    >
      {content}
    </button>
  ) : (
    <a aria-current={current ? "page" : undefined} className={classes} {...props}>
      {content}
    </a>
  );
}
