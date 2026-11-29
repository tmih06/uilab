// uilab (https://uilab.tmih06.com) · MIT License
// Copyright (c) 2026 TUFFUI contributors
// Copyright (c) 2026 tmih06
"use client";

import {
  Tabs as UiTabs,
  TabsIndicator,
  TabsList as UiTabsList,
  TabsPanel as UiTabsPanel,
  TabsTab as UiTabsTab,
} from "@ui-sdk/react/tabs";
import { createContext, useContext, useMemo, useState } from "react";
import { CSS_EASE_IN_OUT, spring } from "@/lib/motion-tokens";
import { cn } from "@/lib/utils";

type TabsContext = {
  value: string;
  variant: "default" | "pills";
  instant: boolean;
  /** Values whose panel has been shown once, so lazy panels stay mounted. */
  visited: Set<string>;
};

const Ctx = createContext<TabsContext | null>(null);

function useTabs() {
  const ctx = useContext(Ctx);
  if (!ctx) {
    throw new Error("Tab components must be used inside <Tabs>.");
  }
  return ctx;
}

export type TabsProps = {
  value?: string;
  defaultValue: string;
  onValueChange?: (value: string) => void;
  /** `default`: a short bar under the active tab. `pills`: a raised pill behind it. */
  variant?: "default" | "pills";
  /** `automatic` selects on arrow keys; `manual` only moves focus until Enter/Space. */
  activation?: "automatic" | "manual";
  className?: string;
  children: React.ReactNode;
};

export function Tabs({
  value: valueProp,
  defaultValue,
  onValueChange,
  variant = "default",
  activation = "automatic",
  className,
  children,
}: TabsProps) {
  const [inner, setInner] = useState(defaultValue);
  const value = valueProp ?? inner;
  const [instant, setInstant] = useState(false);
  const [visited, setVisited] = useState(() => new Set([value]));

  if (!visited.has(value)) {
    setVisited(new Set(visited).add(value));
  }
  const context = useMemo(
    () => ({ value, variant, instant, visited }),
    [value, variant, instant, visited],
  );

  return (
    <UiTabs
      value={value}
      activation={activation}
      onValueChange={(next, details) => {
        if (next === null) {
          return;
        }
        setInstant(details.source === "keyboard");
        if (valueProp === undefined) {
          setInner(next);
        }
        onValueChange?.(next);
      }}
      className={cn("flex flex-col gap-3", className)}
    >
      <Ctx.Provider value={context}>{children}</Ctx.Provider>
    </UiTabs>
  );
}

export function TabList({
  label,
  className,
  children,
}: {
  /** Accessible name of the tab list. */
  label: string;
  className?: string;
  children: React.ReactNode;
}) {
  const { variant, instant } = useTabs();
  const pill = variant === "pills";

  return (
    <UiTabsList
      aria-label={label}
      className={cn(
        // Tabs wrap onto a second row instead of scrolling sideways when space runs out.
        "relative flex flex-wrap items-center",
        pill
          ? "isolate w-fit max-w-full gap-0.5 rounded-[1.125rem] bg-foreground/[0.05] p-0.5"
          : "gap-1 pb-1.5",
        className,
      )}
    >
      <TabsIndicator
        data-instant={instant || undefined}
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute transition-[top,left,width,height] data-[activation-direction=none]:transition-none data-[instant]:transition-none motion-reduce:transition-none",
          pill ? "rounded-full bg-surface-raised" : "h-0.5 rounded-full bg-foreground",
        )}
        style={{
          top: pill
            ? "var(--active-tab-top)"
            : "calc(var(--active-tab-top) + var(--active-tab-height) + 2px)",
          left: pill
            ? "var(--active-tab-left)"
            : "calc(var(--active-tab-left) + 0.75rem)",
          width: pill
            ? "var(--active-tab-width)"
            : "calc(var(--active-tab-width) - 1.5rem)",
          height: pill ? "var(--active-tab-height)" : undefined,
          transitionDuration: instant ? "0ms" : `${spring.duration * 1000}ms`,
          transitionTimingFunction: CSS_EASE_IN_OUT,
        }}
      />
      {children}
    </UiTabsList>
  );
}

type UiTabsTabProps = React.ComponentProps<typeof UiTabsTab>;

export type TabProps = Omit<
  UiTabsTabProps,
  "value" | "disabled" | "className" | "children"
> & {
  value: string;
  /** Small number after the label, e.g. unread items. */
  count?: number;
  disabled?: boolean;
  className?: string;
  children: React.ReactNode;
};

export function Tab({ value, count, disabled, className, children, ...props }: TabProps) {
  return (
    <UiTabsTab
      value={value}
      disabled={disabled}
      {...props}
      className={cn(
        "group relative flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-[0.8125rem] font-medium whitespace-nowrap transition-[color,scale] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.97] disabled:opacity-40",
        "text-muted-foreground hover:text-foreground data-selected:text-foreground",
        className,
      )}
    >
      <span className="relative">{children}</span>
      {count !== undefined && (
        <span className="relative rounded-full bg-foreground/[0.05] px-1.5 font-mono text-[0.6875rem] leading-4 tabular-nums group-data-selected:bg-foreground/[0.08]">
          {count}
        </span>
      )}
    </UiTabsTab>
  );
}

export function TabPanel({
  value,
  lazy = false,
  className,
  children,
}: {
  value: string;
  /** Mount the panel only once it has been selected; it then stays mounted. */
  lazy?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  const { visited } = useTabs();
  if (lazy && !visited.has(value)) {
    return null;
  }

  return (
    <UiTabsPanel
      value={value}
      keepMounted
      className={cn("rounded-2xl outline-none", className)}
    >
      {children}
    </UiTabsPanel>
  );
}
