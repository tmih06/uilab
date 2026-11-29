"use client";

import { List } from "@phosphor-icons/react";
import { IconButton } from "@/components/ui/action-button";
import { lazyNull } from "@/lib/lazy";
import { useState } from "react";

// Radix and the navigation tree load only when the mobile menu first opens.
const MobileNavDialog = lazyNull<{
  open: boolean;
  onOpenChange: (open: boolean) => void;
}>(async () => ({
  default: (await import("./mobile-nav-dialog")).MobileNavDialog,
}));

export function MobileNav() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <IconButton
        icon={List}
        iconWeight="bold"
        label="Open navigation"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
        title={undefined}
        className="lg:hidden"
      />
      {open && <MobileNavDialog open={open} onOpenChange={setOpen} />}
    </>
  );
}
