"use client";

import { MagnifyingGlass, X } from "@phosphor-icons/react";
import { IconButton } from "@/components/ui/action-button";
import { bareInput, scrolling } from "@/lib/recipes";
import { cn } from "@/lib/utils";
import {
  DialogBackdrop,
  DialogClose,
  DialogPopup,
  DialogRoot,
  DialogTitle,
} from "@/components/ui/modal-sheet";
import { Panel, shellFrame } from "@/components/ui/surface";
import { useState } from "react";
import { Logo } from "./logo";
import { SidebarNav } from "./sidebar-nav";

export function MobileNavDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [query, setQuery] = useState("");
  const handleOpenChange = (next: boolean) => {
    if (!next) {
      setQuery("");
    }
    onOpenChange(next);
  };

  return (
    <DialogRoot open={open} onOpenChange={handleOpenChange}>
      <DialogBackdrop className="bg-background/70 backdrop-blur-[2px] dark:bg-background/70" />
      <DialogPopup
        className={cn(
          shellFrame,
          "inset-y-2 left-2 flex w-[min(20rem,85vw)] flex-col transition-[translate,opacity] data-ending-style:-translate-x-3 data-ending-style:opacity-0 data-starting-style:-translate-x-3 data-starting-style:opacity-0",
        )}
      >
        <div className="flex h-12 items-center justify-between pr-1 pl-3">
          <DialogTitle className="contents">
            <Logo />
          </DialogTitle>
          <DialogClose asChild>
            <IconButton
              icon={X}
              iconWeight="bold"
              label="Close navigation"
              title={undefined}
            />
          </DialogClose>
        </div>
        <div className="px-3 pb-2">
          <div className="flex h-9 items-center gap-2 rounded-full bg-tint px-3">
            <MagnifyingGlass
              weight="fill"
              className="size-4 shrink-0 text-muted-foreground"
              aria-hidden="true"
            />
            <input
              type="text"
              inputMode="search"
              aria-label="Filter navigation"
              placeholder="Filter components…"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              className={cn(bareInput, "h-full min-w-0 flex-1 text-sm")}
            />
            {query && (
              <IconButton
                icon={X}
                iconWeight="bold"
                label="Clear filter"
                onClick={() => setQuery("")}
                className="size-6 shrink-0"
              />
            )}
          </div>
        </div>
        <Panel className={cn(scrolling.y, "min-h-0 flex-1 px-2 py-4")}>
          <SidebarNav query={query} onNavigate={() => handleOpenChange(false)} />
        </Panel>
      </DialogPopup>
    </DialogRoot>
  );
}
