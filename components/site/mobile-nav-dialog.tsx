"use client";

import {
  Dialog,
  DialogBackdrop,
  DialogClose,
  DialogContent,
  DialogTitle,
} from "@ui-sdk/react/dialog";
import { X } from "lucide-react";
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
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogBackdrop className="fixed inset-0 z-50 bg-background/70 backdrop-blur-[2px] data-ending-style:opacity-0 data-starting-style:opacity-0" />
      <DialogContent className="fixed inset-y-2 left-2 z-50 flex w-[min(20rem,85vw)] flex-col rounded-[1.375rem] bg-surface p-1.5 transition-[translate,opacity] outline-none data-ending-style:-translate-x-3 data-ending-style:opacity-0 data-starting-style:-translate-x-3 data-starting-style:opacity-0">
        <div className="flex h-12 items-center justify-between pr-1 pl-3">
          <DialogTitle className="contents">
            <Logo />
          </DialogTitle>
          <DialogClose
            aria-label="Close navigation"
            className="inline-flex size-8 items-center justify-center rounded-full text-muted-foreground transition-[color,background-color,scale] duration-150 ease-ui-out hover:bg-foreground/[0.06] hover:text-foreground active:scale-[0.97]"
          >
            <X className="size-4" aria-hidden="true" />
          </DialogClose>
        </div>
        <div className="flex-1 overflow-y-auto rounded-2xl bg-surface-inset px-2 py-4">
          <SidebarNav onNavigate={() => onOpenChange(false)} />
        </div>
      </DialogContent>
    </Dialog>
  );
}
