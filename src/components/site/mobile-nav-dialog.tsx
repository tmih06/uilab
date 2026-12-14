"use client";

import { X } from "@phosphor-icons/react";
import { IconButton } from "@/components/ui/action-button";
import { cn } from "@/lib/utils";
import {
  DialogBackdrop,
  DialogClose,
  DialogPopup,
  DialogRoot,
  DialogTitle,
} from "@/components/ui/modal-sheet";
import { Panel, shellFrame } from "@/components/ui/surface";
import { Logo } from "./logo";
import { SidebarNav } from "./sidebar-nav";

export function MobileNavDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <DialogRoot open={open} onOpenChange={onOpenChange}>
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
        <Panel className="flex-1 overflow-y-auto px-2 py-4">
          <SidebarNav onNavigate={() => onOpenChange(false)} />
        </Panel>
      </DialogPopup>
    </DialogRoot>
  );
}
