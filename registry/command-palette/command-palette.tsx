// uilab (https://uilab.tmih06.com) · MIT License
// Copyright (c) 2026 TUFFUI contributors
// Copyright (c) 2026 tmih06
"use client";

import { ArrowRight, MagnifyingGlass } from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandGroupLabel,
  CommandInput,
  CommandItem,
  CommandList,
} from "@ui-sdk/react/command";
import { Kbd, KeyCombo } from "@/components/ui/key-hint";
import {
  DialogBackdrop,
  DialogPopup,
  DialogRoot,
  DialogTitle,
} from "@/components/ui/modal-sheet";
import { shellFrame } from "@/components/ui/surface";
import { cn } from "@/lib/utils";

export type CommandPaletteItem = {
  value: string;
  label: React.ReactNode;
  keywords?: Array<string>;
  icon?: Icon;
  disabled?: boolean;
};

export type CommandPaletteGroup = {
  id: string;
  label: string;
  items: Array<CommandPaletteItem>;
};

export type CommandPaletteLabels = {
  search: string;
  placeholder: string;
  empty: string;
};

const defaultLabels: CommandPaletteLabels = {
  search: "Search commands",
  placeholder: "Search commands…",
  empty: "No results.",
};

/** Search-shaped button that opens a command palette. */
export function SearchTrigger({
  label = "Search components",
  placeholder = "Search components…",
  shortcut = "mod+k",
  className,
  ...props
}: React.ComponentProps<"button"> & {
  label?: string;
  placeholder?: string;
  shortcut?: string;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-keyshortcuts="Meta+K Control+K"
      className={cn(
        "group flex h-8 items-center gap-2 rounded-full bg-foreground/[0.05] pr-1.5 pl-3 text-sm text-muted-foreground transition-[color,background-color,scale] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover:bg-foreground/[0.08] hover:text-foreground active:scale-[0.97]",
        className,
      )}
      {...props}
    >
      <MagnifyingGlass weight="fill" className="size-3.5" aria-hidden="true" />
      <span className="flex-1 text-start">{placeholder}</span>
      <KeyCombo keys={shortcut} className="hidden sm:inline-flex" />
    </button>
  );
}

const itemClass =
  "group flex cursor-pointer items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm outline-none data-highlighted:bg-foreground/[0.06]";

/** Grouped command list with contains filtering and keyboard highlighting. */
export function CommandPalette({
  groups,
  onAction,
  labels: overrides,
  className,
}: {
  groups: Array<CommandPaletteGroup>;
  onAction: (value: string) => void;
  labels?: Partial<CommandPaletteLabels>;
  className?: string;
}) {
  // react-doctor-disable-next-line react-doctor/no-spread-props-over-defaults-clobbers-with-undefined
  const labels = { ...defaultLabels, ...overrides };
  return (
    <Command
      aria-label={labels.search}
      loop
      filter="contains"
      onAction={onAction}
      className={className}
    >
      <div className="flex items-center gap-2 px-3">
        <MagnifyingGlass
          weight="fill"
          className="size-4 text-muted-foreground"
          aria-hidden="true"
        />
        <CommandInput
          autoFocus
          aria-label={labels.search}
          placeholder={labels.placeholder}
          className="h-11 w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
        />
        <Kbd className="rounded-full bg-surface-raised px-2 font-mono leading-5">esc</Kbd>
      </div>
      <CommandEmpty className="px-3 py-8 text-center text-sm text-muted-foreground">
        {labels.empty}
      </CommandEmpty>
      <CommandList className="max-h-[min(60vh,420px)] scroll-py-2 overflow-y-auto rounded-2xl bg-surface-inset p-2">
        {groups.map((group) => (
          <CommandGroup key={group.id}>
            <CommandGroupLabel className="px-2.5 pt-2 pb-1 text-[0.75rem] font-medium text-muted-foreground">
              {group.label}
            </CommandGroupLabel>
            {group.items.map((item) => {
              const ItemIcon = item.icon;
              return (
                <CommandItem
                  key={item.value}
                  value={item.value}
                  label={typeof item.label === "string" ? item.label : undefined}
                  keywords={item.keywords}
                  disabled={item.disabled}
                  className={itemClass}
                >
                  {ItemIcon && (
                    <ItemIcon
                      weight="fill"
                      className="size-4 text-muted-foreground"
                      aria-hidden="true"
                    />
                  )}
                  <span className="flex-1 truncate">{item.label}</span>
                  <ArrowRight
                    weight="bold"
                    className="size-3.5 text-muted-foreground opacity-0 group-data-highlighted:opacity-100 rtl:-scale-x-100"
                    aria-hidden="true"
                  />
                </CommandItem>
              );
            })}
          </CommandGroup>
        ))}
      </CommandList>
    </Command>
  );
}

/** Top-positioned command dialog; focus and dismissal come from the dialog primitive. */
export function CommandDialog({
  open,
  onOpenChange,
  title = "Search",
  groups,
  onAction,
  labels,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: string;
  groups: Array<CommandPaletteGroup>;
  onAction: (value: string) => void;
  labels?: Partial<CommandPaletteLabels>;
}) {
  return (
    <DialogRoot open={open} onOpenChange={onOpenChange}>
      <DialogBackdrop className="bg-background/60 backdrop-blur-[2px] dark:bg-background/60" />
      <DialogPopup
        className={cn(
          shellFrame,
          "top-[14vh] left-1/2 w-[calc(100%-2rem)] max-w-xl -translate-x-1/2 overflow-hidden",
        )}
      >
        <DialogTitle className="sr-only">{title}</DialogTitle>
        <CommandPalette groups={groups} onAction={onAction} labels={labels} />
      </DialogPopup>
    </DialogRoot>
  );
}
