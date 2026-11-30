// uilab (https://uilab.tmih06.com) · MIT License
// Copyright (c) 2026 TUFFUI contributors
// Copyright (c) 2026 tmih06
"use client";

import { useLabels } from "@/components/ui/i18n";
import { MagnifyingGlass } from "@phosphor-icons/react";
import { KeyCombo, useIsMac } from "@/components/ui/key-hint";
import { cn } from "@/lib/utils";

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
  const labels = useLabels(
    "command-palette.trigger",
    defaultTriggerLabels,
    labelOverrides,
  );
  const onMac = useIsMac();
  return (
    <button
      // oxlint-disable-next-line react/button-has-type -- type is destructured with a safe button default
      type={type}
      aria-keyshortcuts={shortcut ? ariaKeys(shortcut, onMac) : undefined}
      className={cn(
        "flex h-8 items-center gap-2 rounded-full bg-surface-raised ps-3 pe-1.5 text-sm text-muted-foreground transition-[color,background-color,scale] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] select-none hover:bg-[color-mix(in_oklab,var(--surface-raised),var(--foreground)_7%)] hover:text-foreground active:scale-[0.97]",
        className,
      )}
      {...props}
    >
      <MagnifyingGlass weight="fill" className="size-3.5 shrink-0" aria-hidden="true" />
      <span className="min-w-0 flex-1 truncate text-start">{labels.search}</span>
      {shortcut && (
        <KeyCombo keys={shortcut} aria-hidden="true" className="@max-sm:hidden" />
      )}
    </button>
  );
}
