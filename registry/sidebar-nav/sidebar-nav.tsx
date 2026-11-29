// uilab (https://uilab.tmih06.com) · MIT License
// Copyright (c) 2026 TUFFUI contributors
// Copyright (c) 2026 tmih06
"use client";

import { CaretRight } from "@phosphor-icons/react";
import {
  Collapsible,
  CollapsiblePanel,
  CollapsibleTrigger,
} from "@ui-sdk/react/collapsible";
import { useMemo, useState, useSyncExternalStore } from "react";
import { cn } from "@/lib/utils";

export type SidebarNavLink = {
  id: string;
  href: string;
  label: React.ReactNode;
  badge?: string;
};

export type SidebarNavGroup = {
  id: string;
  title: string;
  count?: number;
  links: Array<SidebarNavLink>;
};

const listenersByKey = new Map<string, Set<() => void>>();
const memoryByKey = new Map<string, string>();

function listeners(key: string) {
  let set = listenersByKey.get(key);
  if (!set) {
    set = new Set();
    listenersByKey.set(key, set);
  }
  return set;
}

function parse(raw: string) {
  try {
    const value: unknown = JSON.parse(raw);
    return Array.isArray(value)
      ? value.filter((x): x is string => typeof x === "string")
      : [];
  } catch {
    return [];
  }
}

function useCollapsed(storageKey?: string) {
  const key = storageKey ?? "sidebar-nav:collapsed";
  const subscribe = (listener: () => void) => {
    if (!storageKey) {
      return () => {};
    }
    listeners(key).add(listener);
    return () => listeners(key).delete(listener);
  };
  const read = () => {
    if (!storageKey) {
      return "[]";
    }
    try {
      return localStorage.getItem(key) ?? memoryByKey.get(key) ?? "[]";
    } catch {
      return memoryByKey.get(key) ?? "[]";
    }
  };
  const raw = useSyncExternalStore(subscribe, read, () => "[]");
  const collapsed = useMemo(() => parse(raw), [raw]);
  const toggle = (id: string) => {
    if (!storageKey) {
      return;
    }
    const next = collapsed.includes(id)
      ? collapsed.filter((x) => x !== id)
      : [...collapsed, id];
    memoryByKey.set(key, JSON.stringify(next));
    try {
      localStorage.setItem(key, memoryByKey.get(key) ?? "[]");
    } catch {
      // Blocked storage still leaves the in-memory copy.
    }
    listeners(key).forEach((listener) => listener());
  };
  return { collapsed, toggle };
}

/** Grouped documentation navigation with collapsible sections and link rows. */
export function SidebarNav({
  groups,
  currentPath,
  label = "Documentation",
  storageKey,
  onNavigate,
  className,
}: {
  groups: Array<SidebarNavGroup>;
  currentPath: string;
  label?: string;
  storageKey?: string;
  onNavigate?: () => void;
  className?: string;
}) {
  const { collapsed, toggle } = useCollapsed(storageKey);
  const [closedHere, setClosedHere] = useState({ path: currentPath, id: "" });
  const closedId = closedHere.path === currentPath ? closedHere.id : "";

  const isOpen = (group: SidebarNavGroup) => {
    const current = group.links.some((link) => link.href === currentPath);
    return current ? closedId !== group.id : !collapsed.includes(group.id);
  };
  const change = (group: SidebarNavGroup, open: boolean) => {
    const current = group.links.some((link) => link.href === currentPath);
    if (current) {
      setClosedHere({ path: currentPath, id: open ? "" : group.id });
    }
    if (collapsed.includes(group.id) === open) {
      toggle(group.id);
    }
  };

  return (
    <nav aria-label={label} className={cn("flex flex-col gap-4 text-sm", className)}>
      {groups.map((group) => (
        <NavGroup
          key={group.id}
          group={group}
          open={isOpen(group)}
          currentPath={currentPath}
          onOpenChange={(open) => change(group, open)}
          onNavigate={onNavigate}
        />
      ))}
    </nav>
  );
}

function NavGroup({
  group,
  open,
  currentPath,
  onOpenChange,
  onNavigate,
}: {
  group: SidebarNavGroup;
  open: boolean;
  currentPath: string;
  onOpenChange: (open: boolean) => void;
  onNavigate?: () => void;
}) {
  const [instant, setInstant] = useState(false);
  return (
    <Collapsible
      open={open}
      onOpenChange={(next, details) => {
        setInstant(details.source === "keyboard");
        onOpenChange(next);
      }}
    >
      <h2>
        <CollapsibleTrigger
          data-instant={instant || undefined}
          className="group flex w-full items-center gap-1.5 rounded-lg px-3 py-1 text-[0.75rem] font-medium text-foreground/40 transition-[color,scale] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover:text-foreground/70 active:scale-[0.98]"
        >
          <CaretRight
            weight="bold"
            aria-hidden="true"
            className={cn(
              "size-3.5 shrink-0 transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] group-data-open:rotate-90 motion-reduce:transition-none rtl:-scale-x-100 rtl:group-data-open:scale-x-[-1] rtl:group-data-open:rotate-90",
            )}
          />
          <span className="flex-1 text-start">{group.title}</span>
          {group.count !== undefined && (
            <span className="font-mono tabular-nums" aria-label={`${group.count} items`}>
              {group.count}
            </span>
          )}
        </CollapsibleTrigger>
      </h2>
      <CollapsiblePanel
        className="overflow-hidden opacity-100 transition-[height,opacity] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] data-closed:opacity-0 data-ending-style:opacity-0 data-instant:transition-none data-starting-style:opacity-0 motion-reduce:transition-none"
        style={{ height: "var(--collapsible-panel-height)" }}
      >
        <ul className="mt-0.5 flex flex-col gap-px">
          {group.links.map((link) => {
            const active = link.href === currentPath;
            return (
              <li key={link.id}>
                <a
                  href={link.href}
                  onClick={onNavigate}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "relative flex items-center justify-between rounded-xl px-3 py-1.5 transition-colors",
                    active
                      ? "bg-surface-raised font-medium text-foreground"
                      : "text-foreground/75 hover:bg-foreground/[0.05] hover:text-foreground",
                  )}
                >
                  <span className="truncate">{link.label}</span>
                  {link.badge && (
                    <span className="rounded-full bg-foreground/[0.06] px-1.5 text-[0.6875rem] leading-4 font-medium text-muted-foreground">
                      {link.badge}
                    </span>
                  )}
                </a>
              </li>
            );
          })}
        </ul>
      </CollapsiblePanel>
    </Collapsible>
  );
}
