// uilab (https://uilab.tmih06.com) · MIT License
// Copyright (c) 2026 TUFFUI contributors
// Copyright (c) 2026 tmih06
"use client";

import { useLabels } from "@/components/ui/i18n";
import { MagnifyingGlass } from "@phosphor-icons/react";
import { KeyCombo, useIsMac } from "@/components/ui/key-hint";
import { FieldTrigger } from "@/components/ui/field";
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
  /** Hide the "Search…" text below the small breakpoint, leaving an icon-only trigger. Applies below the small viewport width, and inside a narrow `@container` when one wraps the trigger. The hidden text still names the button (unless you pass your own `aria-label`). */
  collapseLabelOnSmall?: boolean;
  /** UI strings, for translating. */
  labels?: Partial<SearchTriggerLabels>;
};

/**
 * Button-styled search field placeholder that opens a command palette. The key
 * chips hide below the small viewport breakpoint, and when the surrounding
 * container is narrow (when there is one), so they never crowd the label out.
 */
export function SearchTrigger({
  shortcut = "mod+k",
  collapseLabelOnSmall = false,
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
    <FieldTrigger
      type={type}
      size="sm"
      empty
      labelClassName={collapseLabelOnSmall ? "max-sm:hidden @max-sm:hidden" : undefined}
      aria-label={collapseLabelOnSmall ? labels.search : undefined}
      aria-keyshortcuts={shortcut ? ariaKeys(shortcut, onMac) : undefined}
      className={cn("w-auto ps-3 hover:text-foreground", className)}
      icon={
        <MagnifyingGlass weight="fill" className="size-3.5 shrink-0" aria-hidden="true" />
      }
      trailing={
        shortcut && (
          <KeyCombo
            keys={shortcut}
            aria-hidden="true"
            className="max-sm:hidden @max-sm:hidden"
          />
        )
      }
      {...props}
    >
      {labels.search}
    </FieldTrigger>
  );
}
