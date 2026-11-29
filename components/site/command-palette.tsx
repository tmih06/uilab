"use client";

import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandGroupLabel,
  CommandInput,
  CommandItem,
  CommandList,
} from "@ui-sdk/react/command";
import { ArrowRight, Box, FileText, Search } from "lucide-react";
import { docsPages, entriesByCategory, getTag } from "@/lib/catalog";

const groups = entriesByCategory();

export function CommandPalette({ onSelect }: { onSelect: (href: string) => void }) {
  return (
    <Command
      aria-label="Search components and docs"
      loop
      filter="contains"
      onAction={(href) => onSelect(href)}
    >
      <div className="flex items-center gap-2 px-3">
        <Search className="size-4 text-muted-foreground" aria-hidden="true" />
        <CommandInput
          autoFocus
          aria-label="Search components and docs"
          placeholder="Search components and docs…"
          className="h-11 w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
        />
        <kbd className="rounded-full bg-surface-raised px-2 font-mono text-[0.6875rem] leading-5 text-muted-foreground">
          esc
        </kbd>
      </div>
      <CommandEmpty className="px-3 py-8 text-center text-sm text-muted-foreground">
        No results.
      </CommandEmpty>
      <CommandList className="max-h-[min(60vh,420px)] scroll-py-2 overflow-y-auto rounded-2xl bg-surface-inset p-2">
        <CommandGroup>
          <CommandGroupLabel className="px-2.5 pt-2 pb-1 text-[0.75rem] font-medium text-muted-foreground">
            Docs
          </CommandGroupLabel>
          {docsPages.map((page) => (
            <CommandItem
              key={page.href}
              value={page.href}
              label={page.name}
              className={itemClass}
            >
              <FileText className="size-4 text-muted-foreground" aria-hidden="true" />
              {page.name}
            </CommandItem>
          ))}
        </CommandGroup>
        {groups.map((group) => (
          <CommandGroup key={group.id}>
            <CommandGroupLabel className="px-2.5 pt-2 pb-1 text-[0.75rem] font-medium text-muted-foreground">
              {group.name}
            </CommandGroupLabel>
            {group.entries.map((entry) => (
              <CommandItem
                key={entry.slug}
                value={`/components/${entry.slug}`}
                label={entry.name}
                keywords={[
                  entry.description,
                  group.name,
                  ...entry.tags.map((id) => getTag(id).name),
                ]}
                className={itemClass}
              >
                <Box className="size-4 text-muted-foreground" aria-hidden="true" />
                <span className="flex-1 truncate">{entry.name}</span>
                <ArrowRight
                  className="size-3.5 text-muted-foreground opacity-0 group-data-highlighted:opacity-100"
                  aria-hidden="true"
                />
              </CommandItem>
            ))}
          </CommandGroup>
        ))}
      </CommandList>
    </Command>
  );
}

const itemClass =
  "group flex cursor-pointer items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm outline-none data-highlighted:bg-foreground/[0.06]";
