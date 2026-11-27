"use client";

import { Dialog, VisuallyHidden } from "radix-ui";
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
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-background/60 backdrop-blur-[2px]" />
        <Dialog.Content
          className="fixed top-[14vh] left-1/2 z-50 w-[calc(100%-2rem)] max-w-xl -translate-x-1/2 overflow-hidden rounded-[1.375rem] bg-surface p-1.5"
          aria-describedby={undefined}
        >
          <VisuallyHidden.Root>
            <Dialog.Title>Search</Dialog.Title>
          </VisuallyHidden.Root>
          <CommandPalette onSelect={onSelect} />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
