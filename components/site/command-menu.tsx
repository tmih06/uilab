"use client";

import { Search } from "lucide-react";
import { lazyNull } from "@/lib/lazy";
import { useRouter } from "@/lib/navigation";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

// Radix, cmdk and the result list load only when the palette first opens.
const CommandDialog = lazyNull<{
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelect: (href: string) => void;
}>(async () => ({
  default: (await import("./command-dialog")).CommandDialog,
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
      <button
        type="button"
        aria-label="Search components"
        aria-keyshortcuts="Meta+K"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
        className={cn(
          "group flex h-8 items-center gap-2 rounded-full bg-foreground/[0.05] pr-1.5 pl-3 text-sm text-muted-foreground transition-[color,background-color,scale] duration-150 ease-ui-out hover:bg-foreground/[0.08] hover:text-foreground active:scale-[0.97]",
          className,
        )}
      >
        <Search className="size-3.5" aria-hidden="true" />
        <span className="flex-1 text-left">Search components…</span>
        <kbd className="hidden rounded-full bg-surface-raised px-2 font-mono text-[0.6875rem] leading-5 sm:inline-block">
          ⌘K
        </kbd>
      </button>
      {open && <CommandDialog open={open} onOpenChange={setOpen} onSelect={go} />}
    </>
  );
}
