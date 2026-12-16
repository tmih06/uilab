"use client";

import type { ReactNode } from "react";
import { CopyButton } from "@/components/ui/action-button";
import { Panel, shellFrame } from "@/components/ui/surface";
import { Tab, TabList, TabPanel, Tabs } from "@/components/ui/tab-panels";
import { cn } from "@/lib/utils";

const managers = {
  pnpm: "pnpm dlx shadcn@latest add",
  npm: "npx shadcn@latest add",
  yarn: "yarn dlx shadcn@latest add",
  bun: "bunx --bun shadcn@latest add",
} as const;

// The manager last picked, so the next block opens on it.
let preferred = "pnpm";

function commandTokenClass(token: string, index: number): string {
  if (index === 0) {
    return "font-medium text-[#a626a4] dark:text-[#ff7ab2]";
  }
  if (token.startsWith("shadcn")) {
    return "text-[#b45309] dark:text-[#ffb757]";
  }
  if (token.startsWith("-")) {
    return "text-[#0550ae] dark:text-[#79c0ff]";
  }
  return "text-[#0550ae] dark:text-[#79c0ff]";
}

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
      {Object.entries(managers).map(([name, command]) => {
        const tokens = command.split(" ");
        return (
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
                <span
                  aria-hidden="true"
                  className="me-2 text-muted-foreground/60 select-none"
                >
                  $
                </span>
                {tokens.map((token, i) => (
                  <span key={`${token}-${i}`} className={commandTokenClass(token, i)}>
                    {token}{" "}
                  </span>
                ))}
                <span className="text-[#1a7f37] dark:text-[#7ee787]">{url}</span>
              </code>
              <CopyButton value={`${command} ${url}`} />
            </Panel>
          </TabPanel>
        );
      })}
    </Tabs>
  );
}
