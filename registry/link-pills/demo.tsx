"use client";

import { useState } from "react";
import { LinkPills } from "./link-pills";
import type { LinkPillItem } from "./link-pills";

// Real hrefs, so a middle click or ⌘-click opens the filtered view in a new
// tab even though plain clicks filter in place. Eight pills in a narrow
// column wrap onto three rows, and the highlight follows across rows.
const items: Array<LinkPillItem> = [
  { key: "all", href: "?topic=all", label: "All", count: 81 },
  {
    key: "ai",
    href: "?topic=ai",
    label: "AI product",
    count: 34,
    title: "Agents, chat and voice",
  },
  { key: "input", href: "?topic=input", label: "Input", count: 12 },
  { key: "data", href: "?topic=data", label: "Data", count: 9 },
  { key: "layout", href: "?topic=layout", label: "Layout", count: 8 },
  { key: "charts", href: "?topic=charts", label: "Charts", count: 7 },
  { key: "forms", href: "?topic=forms", label: "Forms", count: 6 },
  { key: "feedback", href: "?topic=feedback", label: "Feedback" },
];

export default function LinkPillsDemo({ thumbnail }: { thumbnail?: boolean }) {
  const [active, setActive] = useState("all");
  const [via, setVia] = useState<"keyboard" | "pointer" | null>(null);

  return (
    <div className="flex w-full max-w-sm flex-col gap-3">
      <LinkPills
        label="Topic"
        items={items}
        activeKey={active}
        onValueChange={(key, details) => {
          setActive(key);
          setVia(details.keyboard ? "keyboard" : "pointer");
        }}
      />
      {!thumbnail && (
        <p className="text-xs text-muted-foreground">
          {active === "all" ? (
            "Showing everything"
          ) : (
            <>Filtered to “{items.find((item) => item.key === active)?.label}”</>
          )}
          {via ? ` · last change by ${via}` : " · tab to a pill, enter selects"}
        </p>
      )}
    </div>
  );
}
