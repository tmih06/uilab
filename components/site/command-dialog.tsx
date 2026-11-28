"use client";

import { Dialog, DialogBackdrop, DialogContent, DialogTitle } from "@ui-sdk/react/dialog";
import { CommandPalette } from "./command-palette";

export function CommandDialog({
  open,
  onOpenChange,
  onSelect,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelect: (href: string) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogBackdrop className="fixed inset-0 z-50 bg-background/60 backdrop-blur-[2px]" />
      <DialogContent className="fixed top-[14vh] left-1/2 z-50 w-[calc(100%-2rem)] max-w-xl -translate-x-1/2 overflow-hidden rounded-[1.375rem] bg-surface p-1.5 outline-none">
        <DialogTitle className="sr-only">Search</DialogTitle>
        <CommandPalette onSelect={onSelect} />
      </DialogContent>
    </Dialog>
  );
}
