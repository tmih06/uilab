// uilab (https://uilab.tmih06.com) · MIT License
// Copyright (c) 2026 TUFFUI contributors
// Copyright (c) 2026 tmih06
"use client";

import { useLabels } from "@/components/ui/i18n";
import { ArrowRight, MagnifyingGlass } from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandGroupLabel,
  CommandInput,
  CommandItem,
  CommandItemIcon,
  CommandList,
  CommandShortcut,
} from "@ui-sdk/react/command";
import type { SearchFilter } from "@ui-sdk/react/command";
import { useState } from "react";
import { Kbd } from "@/components/ui/key-hint";
import {
  DialogBackdrop,
  DialogPopup,
  DialogRoot,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/modal-sheet";
import { shellFrame } from "@/components/ui/surface";
import { listRowClasses } from "@/components/ui/list-row";
import { bareInput, scrolling } from "@/lib/recipes";
import { cn } from "@/lib/utils";

export type CommandPaletteItem = {
  /** Passed to `onAction` when the command runs. */
  value: string;
  /** The text shown and matched by the search. */
  label: string;
  /** One muted line under the label, truncated to the row width. */
  description?: string;
  /** Short pill at the end of the row, like `"Soon"`. */
  badge?: string;
  /** Marks the command the reader is already on: tinted row, stronger badge. */
  current?: boolean;
  /** More words the search matches, like synonyms. */
  keywords?: Array<string>;
  /** Leading Phosphor icon, rendered filled. */
  icon?: Icon;
  /** Keys that run the command while the palette is open, like `"mod+p"`. Shown at the end of the row. */
  shortcut?: string;
  disabled?: boolean;
};

export type CommandPaletteGroup = {
  id: string;
  label: string;
  /** Shown next to the label, like the number of commands in the group. */
  count?: number;
  items: Array<CommandPaletteItem>;
};

export type CommandPaletteLabels = {
  /** Accessible name of the search field. */
  input: string;
  /** Search field placeholder. */
  placeholder: string;
  /** Shown when no command matches. */
  empty: string;
};

const defaultLabels: CommandPaletteLabels = {
  input: "Search commands",
  placeholder: "Type a command or search…",
  empty: "No results.",
};

const row = cn(listRowClasses({ item: true }), "group cursor-pointer py-2 text-sm");

// When any row in a group has an icon, rows without one keep an empty icon
// column so every label starts on the same line.
const hasIcons = (items: Array<CommandPaletteItem>) => items.some((item) => item.icon);

export type CommandPaletteProps = {
  groups: Array<CommandPaletteGroup>;
  /** Runs with the value of the chosen command. Return a Promise to mark it pending. */
  onAction?: (value: string) => void | Promise<void>;
  /** How typing narrows the list: "fuzzy", "contains", "startsWith", a function, or false. */
  filter?: SearchFilter;
  /** Whether arrow keys wrap from the last command to the first. */
  loop?: boolean;
  /** Focus the search field as soon as the palette mounts — for use inside a dialog. */
  autoFocus?: boolean;
  /** Runs on every search text change, so hosts can report or pre-filter results. */
  onQueryChange?: (query: string) => void;
  /** Extra row between the search field and the list, like filter pills. */
  header?: React.ReactNode;
  /** Extra row below the list, like keyboard hints. */
  footer?: React.ReactNode;
  /** UI strings, for translating. */
  labels?: Partial<CommandPaletteLabels>;
  className?: string;
};

/**
 * A search field over an always-open list of commands. Filtering, highlight and
 * keyboard behavior come from ui-sdk's command; groups with no match hide.
 * Inline it grows with its content — `CommandDialog` puts it over the page.
 */
export function CommandPalette({
  groups,
  onAction,
  filter = "contains",
  loop = true,
  autoFocus = false,
  onQueryChange,
  header,
  footer,
  labels: labelOverrides,
  className,
}: CommandPaletteProps) {
  const labels = useLabels("command-palette", defaultLabels, labelOverrides);
  return (
    <Command
      loop={loop}
      filter={filter}
      onAction={onAction}
      onQueryChange={onQueryChange ? (query) => onQueryChange(query) : undefined}
      className={className}
    >
      <div className="flex items-center px-3 py-1">
        <MagnifyingGlass
          weight="fill"
          className="size-4 shrink-0 text-muted-foreground"
          aria-hidden="true"
        />
        <CommandInput
          autoFocus={autoFocus}
          aria-label={labels.input}
          placeholder={labels.placeholder}
          className={cn(bareInput, "h-9 w-full min-w-0 px-2 text-sm")}
        />
        <Kbd className="ms-2 rounded-full bg-surface-raised px-2 font-mono leading-5 font-normal">
          esc
        </Kbd>
      </div>
      {header}
      <CommandEmpty className="px-3 py-8 text-center text-sm text-muted-foreground empty:py-0">
        {labels.empty}
      </CommandEmpty>
      <CommandList
        className={cn(
          scrolling.y,
          "max-h-[min(65dvh,480px)] scroll-py-2 rounded-2xl bg-surface-inset p-2",
        )}
      >
        {groups.map((group) => (
          <CommandGroup key={group.id}>
            <CommandGroupLabel className="flex items-baseline gap-1.5 px-2.5 pt-2 pb-1 text-[0.75rem] font-medium text-muted-foreground">
              <span>{group.label}</span>
              {group.count !== undefined && (
                <span className="font-mono text-[0.6875rem] tabular-nums opacity-70">
                  {group.count}
                </span>
              )}
            </CommandGroupLabel>
            {group.items.map((item) => (
              <CommandItem
                key={item.value}
                value={item.value}
                label={item.label}
                keywords={item.keywords}
                shortcut={item.shortcut}
                disabled={item.disabled}
                data-current={item.current || undefined}
                className={cn(row, item.current && "bg-tint")}
              >
                {item.icon ? (
                  <CommandItemIcon>
                    <item.icon
                      weight="fill"
                      className="size-4 shrink-0 text-muted-foreground"
                      aria-hidden="true"
                    />
                  </CommandItemIcon>
                ) : (
                  hasIcons(group.items) && (
                    <span aria-hidden="true" className="size-4 shrink-0" />
                  )
                )}
                <span className="min-w-0 flex-1">
                  <span className="block truncate">{item.label}</span>
                  {item.description && (
                    <span className="block truncate text-xs font-normal text-muted-foreground">
                      {item.description}
                    </span>
                  )}
                </span>
                {item.badge && (
                  <span
                    className={cn(
                      "shrink-0 rounded-full px-1.5 text-[0.6875rem] leading-4 font-medium",
                      item.current
                        ? "bg-foreground text-background"
                        : "bg-tint text-muted-foreground",
                    )}
                  >
                    {item.badge}
                  </span>
                )}
                {item.shortcut ? (
                  <CommandShortcut className="font-sans text-xs text-muted-foreground" />
                ) : (
                  <ArrowRight
                    weight="bold"
                    className="size-3.5 shrink-0 text-muted-foreground opacity-0 group-data-highlighted:opacity-100 rtl:-scale-x-100"
                    aria-hidden="true"
                  />
                )}
              </CommandItem>
            ))}
          </CommandGroup>
        ))}
      </CommandList>
      {footer}
    </Command>
  );
}

export { SearchTrigger } from "./search-trigger";
export type { SearchTriggerLabels, SearchTriggerProps } from "./search-trigger";

export type CommandDialogLabels = CommandPaletteLabels & {
  /** The dialog's accessible name, visible to screen readers only. */
  title: string;
};

const defaultDialogLabels: CommandDialogLabels = {
  ...defaultLabels,
  title: "Command palette",
};

export type CommandDialogProps = {
  groups: Array<CommandPaletteGroup>;
  /** Runs with the value of the chosen command, then the dialog closes. */
  onAction?: (value: string) => void | Promise<void>;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /**
   * Optional element that opens the dialog, usually `<SearchTrigger />`. It
   * gets the click wiring, the shortcut hotkey and focus return for free.
   */
  trigger?: React.ReactElement;
  /** Keys that press the trigger from anywhere on the page, like `"mod+k"`. */
  shortcut?: string;
  /** How typing narrows the list: "fuzzy", "contains", "startsWith", a function, or false. */
  filter?: SearchFilter;
  /** Whether arrow keys wrap from the last command to the first. */
  loop?: boolean;
  /** Runs on every search text change, so hosts can report or pre-filter results. */
  onQueryChange?: (query: string) => void;
  /** Extra row between the search field and the list, like filter pills. */
  header?: React.ReactNode;
  /** Extra row below the list, like keyboard hints. */
  footer?: React.ReactNode;
  /** UI strings, for translating. */
  labels?: Partial<CommandDialogLabels>;
  /** Extra classes for the floating shell. */
  className?: string;
};

/**
 * The command palette over the page: centered near the top, focus trapped,
 * Esc and the dimmed backdrop close it. Choosing a command runs it and closes
 * the dialog. State props are optional — uncontrolled, it still closes itself.
 */
export function CommandDialog({
  groups,
  onAction,
  open,
  onOpenChange,
  trigger,
  shortcut = "mod+k",
  filter,
  loop,
  onQueryChange,
  header,
  footer,
  labels: labelOverrides,
  className,
}: CommandDialogProps) {
  const labels = useLabels("command-palette.dialog", defaultDialogLabels, labelOverrides);
  // Uncontrolled usage still closes on Esc, backdrop and action: the dialog is
  // always controlled at the ui-sdk level, with internal state as the fallback.
  const [internalOpen, setInternalOpen] = useState(false);
  const isOpen = open ?? internalOpen;
  const setOpen = (next: boolean) => {
    setInternalOpen(next);
    onOpenChange?.(next);
  };

  return (
    <DialogRoot open={isOpen} onOpenChange={setOpen}>
      {trigger && <DialogTrigger render={trigger} shortcut={shortcut} />}
      <DialogBackdrop className="bg-background/60 backdrop-blur-[2px] dark:bg-background/60" />
      <DialogPopup
        className={cn(
          shellFrame,
          "top-[14vh] left-1/2 w-[calc(100%-2rem)] max-w-2xl -translate-x-1/2 overflow-hidden transition-[opacity,scale] duration-[220ms] ease-ui-out data-ending-style:scale-[0.98] data-ending-style:opacity-0 data-ending-style:duration-150 data-starting-style:scale-[0.96] data-starting-style:opacity-0 motion-reduce:scale-100 motion-reduce:transition-none",
          className,
        )}
      >
        <DialogTitle className="sr-only">{labels.title}</DialogTitle>
        <CommandPalette
          groups={groups}
          filter={filter}
          loop={loop}
          autoFocus
          onQueryChange={onQueryChange}
          header={header}
          footer={footer}
          labels={labelOverrides}
          onAction={(value) => {
            const result = onAction?.(value);
            setOpen(false);
            return result;
          }}
        />
      </DialogPopup>
    </DialogRoot>
  );
}
