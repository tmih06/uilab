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
  CommandItemIcon,
  CommandList,
  CommandShortcut,
} from "@ui-sdk/react/command";
import type { SearchFilter } from "@ui-sdk/react/command";
import { useState } from "react";
import { Kbd, KeyCombo, useIsMac } from "@/components/ui/key-hint";
import {
  DialogBackdrop,
  DialogPopup,
  DialogRoot,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/modal-sheet";
import { shellFrame } from "@/components/ui/surface";
import { cn } from "@/lib/utils";

export type CommandPaletteItem = {
  /** Passed to `onAction` when the command runs. */
  value: string;
  /** The text shown and matched by the search. */
  label: string;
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

const row =
  "group flex cursor-pointer items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm outline-none data-disabled:opacity-40 data-highlighted:bg-foreground/[0.06]";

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
  labels: labelOverrides,
  className,
}: CommandPaletteProps) {
  // react-doctor-disable-next-line react-doctor/no-spread-props-over-defaults-clobbers-with-undefined
  const labels = { ...defaultLabels, ...labelOverrides };
  return (
    <Command loop={loop} filter={filter} onAction={onAction} className={className}>
      <div className="flex items-center gap-2 px-3">
        <MagnifyingGlass
          weight="bold"
          className="size-4 shrink-0 text-muted-foreground"
          aria-hidden="true"
        />
        <CommandInput
          autoFocus={autoFocus}
          aria-label={labels.input}
          placeholder={labels.placeholder}
          className="h-11 w-full min-w-0 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
        />
        <Kbd className="rounded-full bg-surface-raised px-2 font-mono leading-5 font-normal">
          esc
        </Kbd>
      </div>
      <CommandEmpty className="px-3 py-8 text-center text-sm text-muted-foreground">
        {labels.empty}
      </CommandEmpty>
      <CommandList className="max-h-[min(60dvh,420px)] scroll-py-2 overflow-y-auto rounded-2xl bg-surface-inset p-2">
        {groups.map((group) => (
          <CommandGroup key={group.id}>
            <CommandGroupLabel className="px-2.5 pt-2 pb-1 text-[0.75rem] font-medium text-muted-foreground">
              {group.label}
            </CommandGroupLabel>
            {group.items.map((item) => (
              <CommandItem
                key={item.value}
                value={item.value}
                label={item.label}
                keywords={item.keywords}
                shortcut={item.shortcut}
                disabled={item.disabled}
                className={row}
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
                <span className="min-w-0 flex-1 truncate">{item.label}</span>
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
    </Command>
  );
}

export type SearchTriggerLabels = {
  /** The visible button text. */
  search: string;
};

const defaultTriggerLabels: SearchTriggerLabels = { search: "Search…" };

// aria-keyshortcuts takes UI Events key names: Meta for ⌘, uppercase letters.
function ariaKeys(combo: string, onMac: boolean) {
  const name = (key: string) => {
    switch (key) {
      case "mod":
      case "cmd":
        return onMac ? "Meta" : "Control";
      case "ctrl":
      case "control":
        return "Control";
      case "alt":
      case "option":
        return "Alt";
      case "shift":
        return "Shift";
      default:
        return key.length === 1 ? key.toUpperCase() : key;
    }
  };
  return combo
    .split("+")
    .map((part) => part.trim().toLowerCase())
    .filter(Boolean)
    .map(name)
    .join("+");
}

export type SearchTriggerProps = React.ComponentProps<"button"> & {
  /**
   * Keys shown as chips and advertised in `aria-keyshortcuts`, like `"mod+k"`.
   * Empty string hides them. Wiring the hotkey is up to you — or use the
   * trigger through `CommandDialog`, which wires it for you.
   */
  shortcut?: string;
  /** UI strings, for translating. */
  labels?: Partial<SearchTriggerLabels>;
};

/**
 * Button-styled search field placeholder that opens a command palette. The key
 * chips hide when the surrounding container is narrow.
 */
export function SearchTrigger({
  shortcut = "mod+k",
  labels: labelOverrides,
  className,
  type = "button",
  ...props
}: SearchTriggerProps) {
  const labels = { ...defaultTriggerLabels, ...labelOverrides };
  const onMac = useIsMac();
  return (
    <button
      // oxlint-disable-next-line react/button-has-type -- type is destructured with a safe button default
      type={type}
      aria-keyshortcuts={shortcut ? ariaKeys(shortcut, onMac) : undefined}
      className={cn(
        "flex h-8 items-center gap-2 rounded-full bg-foreground/[0.05] ps-3 pe-1.5 text-sm text-muted-foreground transition-[color,background-color,scale] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] select-none hover:bg-foreground/[0.08] hover:text-foreground active:scale-[0.97]",
        className,
      )}
      {...props}
    >
      <MagnifyingGlass weight="bold" className="size-3.5 shrink-0" aria-hidden="true" />
      <span className="min-w-0 flex-1 truncate text-start">{labels.search}</span>
      {shortcut && (
        <KeyCombo keys={shortcut} aria-hidden="true" className="@max-sm:hidden" />
      )}
    </button>
  );
}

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
  labels: labelOverrides,
  className,
}: CommandDialogProps) {
  const labels = { ...defaultDialogLabels, ...labelOverrides };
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
          "top-[14vh] left-1/2 w-[calc(100%-2rem)] max-w-xl -translate-x-1/2 overflow-hidden rounded-[1.375rem] bg-surface p-1.5 transition-[opacity,scale] duration-[220ms] ease-[cubic-bezier(0.23,1,0.32,1)] data-ending-style:scale-[0.98] data-ending-style:opacity-0 data-ending-style:duration-150 data-starting-style:scale-[0.96] data-starting-style:opacity-0 motion-reduce:scale-100 motion-reduce:transition-none",
          className,
        )}
      >
        <DialogTitle className="sr-only">{labels.title}</DialogTitle>
        <CommandPalette
          groups={groups}
          filter={filter}
          loop={loop}
          autoFocus
          labels={labels}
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
