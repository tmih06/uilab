"use client";

import { Cube, FileText } from "@phosphor-icons/react";
import { SearchTrigger } from "@/components/ui/search-trigger";
import type {
  CommandDialogProps,
  CommandPaletteGroup,
} from "@/components/ui/command-palette";
import { docsPages, entriesByCategory, getTag } from "@/lib/catalog";
import { lazyNull } from "@/lib/lazy";
import { useRouter } from "@/lib/navigation";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

const groups: Array<CommandPaletteGroup> = [
  {
    id: "docs",
    label: "Docs",
    items: docsPages.map((page) => ({
      value: page.href,
      label: page.name,
      icon: FileText,
    })),
  },
  ...entriesByCategory().map((group) => ({
    id: group.id,
    label: group.name,
    items: group.entries.map((entry) => ({
      value: `/components/${entry.slug}`,
      label: entry.name,
      icon: Cube,
      keywords: [
        entry.description,
        group.name,
        ...entry.tags.map((id) => getTag(id).name),
      ],
    })),
  })),
];

// ui-sdk command and the result list load only when the palette first opens.
const CommandDialog = lazyNull<CommandDialogProps>(async () => ({
  default: (await import("@/components/ui/command-palette")).CommandDialog,
}));

export function CommandMenu({ className }: { className?: string }) {
  const [open, setOpen] = useState(false);
  const router = useRouter();

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() === "k" && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        setOpen((value) => !value);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const go = (href: string) => {
    setOpen(false);
    router.push(href);
  };

  return (
    <>
      <SearchTrigger
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
        className={cn(className)}
      />
      {open && (
        <CommandDialog
          open={open}
          onOpenChange={setOpen}
          groups={groups}
          onAction={go}
          labels={{
            input: "Search components and docs",
            placeholder: "Search components and docs…",
            empty: "No results.",
            title: "Search",
          }}
        />
      )}
    </>
  );
}
