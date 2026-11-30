// uilab (https://uilab.tmih06.com) · MIT License
// Copyright (c) 2026 TUFFUI contributors
// Copyright (c) 2026 tmih06
"use client";

import { useLabels } from "@/components/ui/i18n";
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
  /** Short text in a pill at the end of the row, e.g. "Soon". */
  badge?: string;
};

export type SidebarNavGroup = {
  id: string;
  title: React.ReactNode;
  /** Shown after the title; needs no relation to `links.length`. */
  count?: number;
  links: Array<SidebarNavLink>;
};

export type SidebarNavLabels = {
  /** aria-label for a group's count, since the bare number reads ambiguously. */
  count: (count: number) => string;
};

const defaultLabels: SidebarNavLabels = {
  count: (count) => `${count} items`,
};

export type SidebarNavProps = {
  /** Collapsible sections in order. */
  groups: Array<SidebarNavGroup>;
  /** The current page's path: its link is active and its group opens. */
  currentPath: string;
  /** aria-label of the navigation landmark. */
  label?: string;
  /**
   * localStorage key remembering collapsed groups. Instances sharing a key
   * (like a desktop sidebar and its mobile sheet) stay in sync; storage is
   * per-key in memory when blocked, so toggling always works.
   */
  storageKey?: string;
  /** Runs when a link is pressed, e.g. to close the sheet holding the nav. */
  onNavigate?: () => void;
  /** Screen-reader strings, for translating. */
  labels?: Partial<SidebarNavLabels>;
  className?: string;
};

// Collapsed groups are a per-viewer convenience, so they live in localStorage,
// shared between every nav using the same key. Each key gets one store, with an
// in-memory copy so a blocked or full storage still toggles for the session.
type CollapsedStore = {
  subscribe: (listener: () => void) => () => void;
  read: () => string;
  write: (ids: Array<string>) => void;
};

const stores = new Map<string, CollapsedStore>();

function storeFor(key: string): CollapsedStore {
  const existing = stores.get(key);
  if (existing) {
    return existing;
  }
  const listeners = new Set<() => void>();
  let memory = "[]";
  // Once a write fails the stored value can go stale, so memory wins from then on.
  let writeFailed = false;
  const store: CollapsedStore = {
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    read() {
      if (writeFailed) {
        return memory;
      }
      try {
        return localStorage.getItem(key) ?? memory;
      } catch {
        return memory;
      }
    },
    write(ids) {
      memory = JSON.stringify(ids);
      try {
        localStorage.setItem(key, memory);
      } catch {
        writeFailed = true;
      }
      listeners.forEach((listener) => listener());
    },
  };
  stores.set(key, store);
  return store;
}

/** Stored shape is a plain string array; anything else means defaults. */
function parseCollapsed(raw: string): Array<string> {
  try {
    const saved: unknown = JSON.parse(raw);
    if (!Array.isArray(saved)) {
      return [];
    }
    return saved.filter((id): id is string => typeof id === "string");
  } catch {
    return [];
  }
}

// The server snapshot is always empty, so prerendered HTML shows every group
// open and never depends on the viewer's storage; the real state arrives with
// hydration, like the time zone dependent parts of a clock.
function useCollapsedIds(storageKey: string) {
  const store = storeFor(storageKey);
  const raw = useSyncExternalStore(store.subscribe, store.read, () => "[]");
  const collapsed = useMemo<Array<string>>(() => parseCollapsed(raw), [raw]);
  return { collapsed, write: store.write };
}

/** Grouped navigation with collapsible sections, e.g. a documentation sidebar. */
export function SidebarNav({
  groups,
  currentPath,
  label = "Documentation",
  storageKey = "sidebar-nav:collapsed",
  onNavigate,
  labels: labelOverrides,
  className,
}: SidebarNavProps) {
  // react-doctor-disable-next-line react-doctor/no-spread-props-over-defaults-clobbers-with-undefined
  const labels = useLabels("sidebar-nav", defaultLabels, labelOverrides);
  const { collapsed, write } = useCollapsedIds(storageKey);
  // The group holding the current page opens on arrival, but can still be
  // closed; that choice resets on the next navigation.
  const [closedHere, setClosedHere] = useState({ path: currentPath, id: "" });
  const closedId = closedHere.path === currentPath ? closedHere.id : "";

  const isCurrent = (group: SidebarNavGroup) =>
    group.links.some((link) => link.href === currentPath);
  const isOpen = (group: SidebarNavGroup) =>
    isCurrent(group) ? closedId !== group.id : !collapsed.includes(group.id);

  const changeOpen = (group: SidebarNavGroup, open: boolean) => {
    if (isCurrent(group)) {
      setClosedHere({ path: currentPath, id: open ? "" : group.id });
    }
    // Remember the choice for later visits, when this is no longer the
    // current group and the persisted state takes over.
    if (collapsed.includes(group.id) !== !open) {
      write(open ? collapsed.filter((id) => id !== group.id) : [...collapsed, group.id]);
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
          onOpenChange={(open) => changeOpen(group, open)}
          onNavigate={onNavigate}
          countLabel={labels.count}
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
  countLabel,
}: {
  group: SidebarNavGroup;
  open: boolean;
  currentPath: string;
  onOpenChange: (open: boolean) => void;
  onNavigate?: () => void;
  countLabel: (count: number) => string;
}) {
  // Toggling from the keyboard is instant; a click gets the height animation.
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
            className="size-3.5 shrink-0 transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] group-data-instant:transition-none group-data-open:rotate-90 motion-reduce:transition-none rtl:-scale-x-100"
          />
          <span className="flex-1 text-start">{group.title}</span>
          {group.count !== undefined && (
            <span className="font-mono tabular-nums" aria-label={countLabel(group.count)}>
              {group.count}
            </span>
          )}
        </CollapsibleTrigger>
      </h2>
      <CollapsiblePanel
        render={<ul />}
        data-instant={instant || undefined}
        className="mt-0.5 flex h-(--collapsible-panel-height) flex-col gap-px overflow-hidden opacity-100 transition-[height,opacity] duration-[220ms] ease-[cubic-bezier(0.23,1,0.32,1)] data-ending-style:h-0 data-ending-style:opacity-0 data-ending-style:duration-150 data-instant:transition-none data-starting-style:h-0 data-starting-style:opacity-0 motion-reduce:transition-[opacity]"
      >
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
      </CollapsiblePanel>
    </Collapsible>
  );
}
