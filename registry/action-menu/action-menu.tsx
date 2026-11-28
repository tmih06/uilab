// uilab (https://uilab.tmih06.com) · MIT License
// Copyright (c) 2026 TUFFUI contributors
// Copyright (c) 2026 tmih06
"use client";

import { CaretRight, Check } from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import {
  Menu as UiMenu,
  MenuCheckboxItem,
  MenuContent,
  MenuContextTrigger,
  MenuGroup,
  MenuGroupLabel,
  MenuItem,
  MenuItemIcon,
  MenuItemIndicator,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSub,
  MenuSubContent,
  MenuSubTrigger,
  MenuTrigger,
} from "@ui-sdk/react/menu";
import { useState } from "react";
import { cn } from "@/lib/utils";

type Base = { id: string; label: React.ReactNode; icon?: Icon; disabled?: boolean };

export type MenuItem =
  | (Base & {
      type?: "item";
      /** Shortcut text shown at the end of the row, e.g. "⌘C". */
      shortcut?: string;
      description?: React.ReactNode;
      destructive?: boolean;
      onSelect?: () => void;
    })
  | (Base & {
      type: "checkbox";
      checked: boolean;
      onCheckedChange: (checked: boolean) => void;
    })
  | {
      type: "radio";
      id: string;
      value: string;
      onValueChange: (value: string) => void;
      options: Array<{
        value: string;
        label: React.ReactNode;
        icon?: Icon;
        disabled?: boolean;
      }>;
    }
  | (Base & { type: "submenu"; items: Array<MenuItem> });

/** Items separated by spacing, optionally under a small label. */
export type MenuGroup = { id?: string; label?: string; items: Array<MenuItem> };

const surface =
  "z-50 min-w-48 origin-(--transform-origin) rounded-2xl bg-surface-inset p-1 text-foreground shadow-[0_12px_32px_-12px_rgb(0_0_0/0.28)] outline-none transition-[opacity,scale] duration-[160ms] ease-[cubic-bezier(0.23,1,0.32,1)] data-ending-style:scale-[0.98] data-ending-style:opacity-0 data-ending-style:duration-100 data-starting-style:scale-[0.97] data-starting-style:opacity-0 data-instant:transition-none motion-reduce:scale-100 motion-reduce:transition-none dark:bg-surface-raised dark:shadow-[0_16px_40px_-12px_rgb(0_0_0/0.7)]";
const row =
  "relative flex cursor-default items-center gap-2.5 rounded-xl px-2.5 py-1.5 text-[0.8125rem] outline-none select-none data-disabled:opacity-40 data-highlighted:bg-foreground/[0.07]";

// When any row in a group has an icon, rows without one keep an empty icon
// column so every label starts on the same line.
function Glyph({ icon: IconComponent, reserve }: { icon?: Icon; reserve?: boolean }) {
  if (IconComponent) {
    return (
      <MenuItemIcon>
        <IconComponent weight="fill" className="size-4 shrink-0 text-muted-foreground" />
      </MenuItemIcon>
    );
  }
  return reserve ? <span aria-hidden="true" className="size-4 shrink-0" /> : null;
}

const hasIcons = (items: Array<MenuItem>) =>
  items.some((item) =>
    item.type === "radio" ? item.options.some((o) => o.icon) : !!item.icon,
  );

const textLabel = (label: React.ReactNode) =>
  typeof label === "string" ? label : undefined;

function Items({ groups }: { groups: Array<MenuGroup> }) {
  return groups.map((group, g) => (
    <MenuGroup key={group.id ?? g} className={cn(g > 0 && "mt-1 pt-1")}>
      {group.label && (
        <MenuGroupLabel className="px-2.5 pt-1 pb-0.5 text-[0.6875rem] font-medium text-muted-foreground">
          {group.label}
        </MenuGroupLabel>
      )}
      {group.items.map((item) => (
        <Entry key={item.id} item={item} reserve={hasIcons(group.items)} />
      ))}
    </MenuGroup>
  ));
}

function Entry({ item, reserve }: { item: MenuItem; reserve: boolean }) {
  if (item.type === "checkbox") {
    return (
      <MenuCheckboxItem
        value={item.id}
        label={textLabel(item.label)}
        className={row}
        checked={item.checked}
        onCheckedChange={item.onCheckedChange}
        disabled={item.disabled}
      >
        <Glyph icon={item.icon} reserve={reserve} />
        <span className="flex-1">{item.label}</span>
        <MenuItemIndicator>
          <Check weight="bold" className="size-3.5 text-brand" />
        </MenuItemIndicator>
      </MenuCheckboxItem>
    );
  }
  if (item.type === "radio") {
    return (
      <MenuRadioGroup value={item.value} onValueChange={item.onValueChange}>
        {item.options.map((option) => (
          <MenuRadioItem
            key={option.value}
            value={option.value}
            label={textLabel(option.label)}
            disabled={option.disabled}
            className={row}
          >
            <Glyph icon={option.icon} reserve={reserve} />
            <span className="flex-1">{option.label}</span>
            <MenuItemIndicator>
              <Check weight="bold" className="size-3.5 text-brand" />
            </MenuItemIndicator>
          </MenuRadioItem>
        ))}
      </MenuRadioGroup>
    );
  }
  if (item.type === "submenu") {
    return (
      <MenuSub>
        <MenuSubTrigger
          disabled={item.disabled}
          className={cn(row, "data-open:bg-foreground/[0.07]")}
        >
          <Glyph icon={item.icon} reserve={reserve} />
          <span className="flex-1">{item.label}</span>
          <CaretRight
            weight="bold"
            className="size-3 text-muted-foreground rtl:-scale-x-100"
          />
        </MenuSubTrigger>
        <MenuSubContent sideOffset={6} alignOffset={-4} className={surface}>
          <Items groups={[{ items: item.items }]} />
        </MenuSubContent>
      </MenuSub>
    );
  }
  return (
    <MenuItem
      value={item.id}
      label={textLabel(item.label)}
      className={cn(
        row,
        item.destructive && "text-negative data-highlighted:bg-negative/10",
      )}
      disabled={item.disabled}
      destructive={item.destructive}
      onSelect={item.onSelect}
    >
      {item.icon ? (
        <MenuItemIcon>
          <item.icon
            weight="fill"
            className={cn(
              "size-4 shrink-0",
              item.destructive ? "text-negative" : "text-muted-foreground",
            )}
          />
        </MenuItemIcon>
      ) : (
        <Glyph reserve={reserve} />
      )}
      <span className="min-w-0 flex-1">
        <span className="block">{item.label}</span>
        {item.description && (
          <span className="block text-xs text-muted-foreground">{item.description}</span>
        )}
      </span>
      {item.shortcut && (
        <kbd dir="ltr" className="font-sans text-xs text-muted-foreground">
          {item.shortcut}
        </kbd>
      )}
    </MenuItem>
  );
}

export type MenuProps = {
  /** A single button-like element that opens the menu. */
  trigger: React.ReactElement;
  groups: Array<MenuGroup>;
  side?: "top" | "right" | "bottom" | "left";
  align?: "start" | "center" | "end";
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  className?: string;
};

/** Dropdown menu opened from a trigger button. */
export function Menu({
  trigger,
  groups,
  side = "bottom",
  align = "start",
  open,
  onOpenChange,
  className,
}: MenuProps) {
  const [instant, setInstant] = useState(false);
  return (
    <UiMenu
      open={open}
      onOpenChange={(next, details) => {
        setInstant(details.source === "keyboard");
        onOpenChange?.(next);
      }}
    >
      <MenuTrigger render={trigger} />
      <MenuContent
        side={side}
        align={align}
        sideOffset={6}
        collisionPadding={8}
        data-instant={instant || undefined}
        className={cn(surface, className)}
      >
        <Items groups={groups} />
      </MenuContent>
    </UiMenu>
  );
}

export type ContextMenuProps = {
  /** The area that opens the menu on right-click or long-press. */
  children: React.ReactElement;
  groups: Array<MenuGroup>;
  onOpenChange?: (open: boolean) => void;
  className?: string;
};

/** Right-click (or long-press, or the context-menu key) menu for an area. */
export function ContextMenu({
  children,
  groups,
  onOpenChange,
  className,
}: ContextMenuProps) {
  const [instant, setInstant] = useState(false);
  return (
    <UiMenu
      onOpenChange={(next, details) => {
        setInstant(details.source === "keyboard");
        onOpenChange?.(next);
      }}
    >
      <MenuContextTrigger render={children} />
      <MenuContent
        collisionPadding={8}
        data-instant={instant || undefined}
        className={cn(surface, className)}
      >
        <Items groups={groups} />
      </MenuContent>
    </UiMenu>
  );
}
