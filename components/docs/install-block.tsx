"use client";

import type { ReactNode } from "react";
import { Tab, TabList, TabPanel, Tabs } from "@/components/ui/tab-panels";
import { Panel, shellFrame } from "@/components/ui/surface";
import { cn } from "@/lib/utils";
import { CopyButton } from "@/components/ui/action-button";

const managers = {
  pnpm: "pnpm dlx shadcn@latest add",
  npm: "npx shadcn@latest add",
  yarn: "yarn dlx shadcn@latest add",
  bun: "bunx --bun shadcn@latest add",
} as const;

// The manager last picked, so the next block opens on it.
let preferred = "pnpm";

export function InstallBlock({
  url,
  wrap = false,
  aside,
  className,
}: {
  url: string;
  /** Wraps a long command instead of scrolling it, for narrow places. */
  wrap?: boolean;
  /** Sits at the end of the package manager row. */
  aside?: ReactNode;
  className?: string;
}) {
  return (
    <Tabs
      variant="pills"
      defaultValue={preferred}
      onValueChange={(next) => {
        preferred = next;
      }}
      className={cn(shellFrame, "w-full gap-1.5", className)}
    >
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <TabList label="Package manager">
          {Object.keys(managers).map((name) => (
            <Tab key={name} value={name} className="h-7 px-2 font-mono text-xs">
              {name}
            </Tab>
          ))}
        </TabList>
        {aside}
      </div>
      {Object.entries(managers).map(([name, command]) => (
        <TabPanel key={name} value={name}>
          <Panel className="flex items-center gap-2 py-1.5 ps-3.5 pe-1.5">
            <code
              dir="ltr"
              className={cn(
                "min-w-0 flex-1 py-1.5 font-mono",
                wrap
                  ? "text-xs wrap-anywhere"
                  : "overflow-x-auto text-[0.8125rem] whitespace-nowrap",
              )}
            >
              <span className="text-muted-foreground">{command}</span> {url}
            </code>
            <CopyButton value={`${command} ${url}`} />
          </Panel>
        </TabPanel>
      ))}
    </Tabs>
  );
}
