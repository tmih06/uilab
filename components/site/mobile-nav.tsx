"use client";

import { Menu } from "lucide-react";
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
      <button
        type="button"
        aria-label="Open navigation"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
        className="inline-flex size-8 items-center justify-center rounded-full text-muted-foreground transition-[color,background-color,scale] duration-150 ease-ui-out hover:bg-foreground/[0.06] hover:text-foreground active:scale-[0.97] lg:hidden"
      >
        <Menu className="size-4" aria-hidden="true" />
      </button>
      {open && <MobileNavDialog open={open} onOpenChange={setOpen} />}
    </>
  );
}
