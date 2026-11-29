"use client";

import { useState } from "react";
import { LinkPills } from "@/components/ui/link-pills";

const items = [
  { key: "all", href: "?filter=all", label: "All", count: 81 },
  { key: "reuse", href: "?filter=reuse", label: "Reusable", count: 31 },
  { key: "ai", href: "?filter=ai", label: "AI product", count: 34 },
  { key: "scenario", href: "?filter=scenario", label: "Scenario-specific", count: 16 },
];

export default function LinkPillsDemo() {
  const [active, setActive] = useState("all");
  return (
    <div className="w-full max-w-md">
      <LinkPills
        label="Reuse"
        items={items}
        activeKey={active}
        onValueChange={setActive}
      />
    </div>
  );
}
