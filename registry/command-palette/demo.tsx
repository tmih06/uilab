"use client";

import { FileText, Rocket, Gear } from "@phosphor-icons/react";
import { useState } from "react";
import { CommandDialog, SearchTrigger } from "@/components/ui/command-palette";

const groups = [
  {
    id: "actions",
    label: "Actions",
    items: [
      { value: "deploy", label: "Deploy project", icon: Rocket, keywords: ["release"] },
      {
        value: "settings",
        label: "Open settings",
        icon: Gear,
        keywords: ["preferences"],
      },
    ],
  },
  {
    id: "docs",
    label: "Docs",
    items: [{ value: "install", label: "Installation", icon: FileText }],
  },
];

export default function CommandPaletteDemo() {
  const [open, setOpen] = useState(false);
  return (
    <div className="w-72">
      <SearchTrigger
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
        className="w-full"
      />
      {open && (
        <CommandDialog
          open={open}
          onOpenChange={setOpen}
          groups={groups}
          onAction={() => setOpen(false)}
        />
      )}
    </div>
  );
}
