"use client";

import { Cube, FileText } from "@phosphor-icons/react";
import { Button } from "@/components/ui/action-button";
import { SearchTrigger } from "@/components/ui/search-trigger";
import { Kbd } from "@/components/ui/key-hint";
import type {
  CommandDialogProps,
  CommandPaletteGroup,
} from "@/components/ui/command-palette";
import { docsPages, entriesByCategory, getTag } from "@/lib/catalog";
import { matchesCommandQuery } from "@/lib/command-search";
import { OPEN_COMMAND_MENU_EVENT } from "@/lib/command-menu-event";
import { lazyNull } from "@/lib/lazy";
import { usePathname, useRouter } from "@/lib/navigation";
import { scrolling } from "@/lib/recipes";
import { useCallback, useEffect, useMemo, useState } from "react";
import { cn } from "@/lib/utils";

// Components first (the catalog categories in order), Docs last. Items
// carry their description and tag/category keywords for the token filter.
const ALL = "all";

const componentGroups: Array<CommandPaletteGroup> = entriesByCategory().map((group) => ({
  id: group.id,
  label: group.name,
  items: group.entries.map((entry) => ({
    value: `/components/${entry.slug}`,
    label: entry.name,
    description: entry.description,
    badge: entry.status === "planned" ? "Soon" : undefined,
    icon: Cube,
    // No group name here: "Tools & Approvals" would make every item in
    // the category match a search for "approval". The pills cover
    // category browsing; keywords stay item-specific.
    keywords: [entry.description, entry.slug, ...entry.tags.map((id) => getTag(id).name)],
  })),
}));

const docsGroup: CommandPaletteGroup = {
  id: "docs",
  label: "Docs",
  items: docsPages.map((page) => ({
    value: page.href,
    label: page.name,
    icon: FileText,
    keywords: ["docs", page.name],
  })),
};

const componentCount = componentGroups.reduce(
  (sum, group) => sum + group.items.length,
  0,
);

const pillOptions = [
  { id: ALL, label: "All", count: componentCount + docsGroup.items.length },
  ...componentGroups.map((group) => ({
    id: group.id,
    label: group.label,
    count: group.items.length,
  })),
  { id: docsGroup.id, label: docsGroup.label, count: docsGroup.items.length },
];

// ui-sdk command and the result list load on hover/focus/idle, not first open.
const CommandDialog = lazyNull<CommandDialogProps>(async () => ({
  default: (await import("@/components/ui/command-palette")).CommandDialog,
}));

export function CommandMenu({ className }: { className?: string }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState(ALL);
  const router = useRouter();
  const pathname = usePathname();
  const currentSlug = pathname.startsWith("/components/")
    ? pathname.slice("/components/".length).split("/")[0]
    : "";

  const preload = () => {
    void CommandDialog.preload();
  };

  // Warm the dialog chunk after mount so the first open never stalls.
  // Safari has no requestIdleCallback, so fall back to a timer there.
  useEffect(() => {
    if ("requestIdleCallback" in window) {
      const id = window.requestIdleCallback(preload, { timeout: 2000 });
      return () => window.cancelIdleCallback(id);
    }
    const id = setTimeout(preload, 200);
    return () => clearTimeout(id);
  }, []);

  const applyOpen = useCallback((next: boolean) => {
    if (!next) {
      setQuery("");
      setCategory(ALL);
    }
    setOpen(next);
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() === "k" && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        applyOpen(!open);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, applyOpen]);

  useEffect(() => {
    const onOpenRequest = () => applyOpen(true);
    window.addEventListener(OPEN_COMMAND_MENU_EVENT, onOpenRequest);
    return () => window.removeEventListener(OPEN_COMMAND_MENU_EVENT, onOpenRequest);
  }, [applyOpen]);

  // Pre-filtered groups: the category pill picks the groups, the token
  // matcher picks the items, and ui-sdk just navigates/highlights them
  // (filter={false} below). The current component is marked throughout.
  const groups = useMemo(() => {
    const source =
      category === ALL
        ? [...componentGroups, docsGroup]
        : category === docsGroup.id
          ? [docsGroup]
          : componentGroups.filter((group) => group.id === category);
    const currentValue = currentSlug ? `/components/${currentSlug}` : "";
    return source
      .map((group) => {
        const items = group.items
          .filter((item) => matchesCommandQuery(item, query))
          .map((item) =>
            item.value === currentValue
              ? { ...item, current: true, badge: "Current" }
              : item,
          );
        return { ...group, count: items.length, items };
      })
      .filter((group) => group.items.length > 0);
  }, [category, query, currentSlug]);

  const total = groups.reduce((sum, group) => sum + group.items.length, 0);

  // On a plain open (no search, All), bring the current component into
  // view so its badge is reachable without scrolling the list by hand.
  useEffect(() => {
    if (!open || query || category !== ALL || !currentSlug) {
      return;
    }
    let raf = 0;
    let tries = 0;
    const attempt = () => {
      const el = document.querySelector('[data-current="true"]');
      if (el) {
        el.scrollIntoView({ block: "nearest" });
        return;
      }
      if (++tries < 24) {
        raf = requestAnimationFrame(attempt);
      }
    };
    raf = requestAnimationFrame(attempt);
    return () => cancelAnimationFrame(raf);
  }, [open, query, category, currentSlug]);

  const go = (href: string) => {
    applyOpen(false);
    router.push(href);
  };

  const header = (
    <div className={cn(scrolling.x, "flex gap-1 px-3 pt-2 pb-2.5")}>
      {pillOptions.map((pill) => (
        <Button
          key={pill.id}
          type="button"
          variant="quiet"
          size="sm"
          tabIndex={-1}
          aria-pressed={category === pill.id}
          // Keep focus in the search field: only the filter changes.
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => setCategory(pill.id)}
          className={cn(
            "h-6 shrink-0 px-2.5 text-xs",
            category === pill.id &&
              "bg-foreground text-background hover:bg-foreground hover:text-background",
          )}
        >
          {pill.label}
          <span className="ms-1 tabular-nums opacity-70">{pill.count}</span>
        </Button>
      ))}
    </div>
  );

  const footer = (
    <div className="hidden items-center justify-between gap-3 px-3 py-2 text-xs text-muted-foreground sm:flex">
      <span className="flex items-center gap-1.5">
        <Kbd className="rounded-md bg-tint px-1.5 font-mono text-[0.625rem]">↑↓</Kbd>
        Navigate
        <span aria-hidden="true">·</span>
        <Kbd className="rounded-md bg-tint px-1.5 font-mono text-[0.625rem]">↵</Kbd>
        Open
        <span aria-hidden="true">·</span>
        <Kbd className="rounded-md bg-tint px-1.5 font-mono text-[0.625rem]">Esc</Kbd>
        Close
      </span>
      <span className="tabular-nums">
        {total} {total === 1 ? "result" : "results"}
      </span>
    </div>
  );

  return (
    <>
      <SearchTrigger
        collapseLabelOnSmall
        aria-haspopup="dialog"
        aria-expanded={open}
        onPointerEnter={preload}
        onFocus={preload}
        onClick={() => applyOpen(true)}
        className={cn(className)}
      />
      {open && (
        <CommandDialog
          open={open}
          onOpenChange={applyOpen}
          groups={groups}
          filter={false}
          onQueryChange={setQuery}
          header={header}
          footer={footer}
          onAction={go}
          labels={{
            input: "Search components and docs",
            placeholder: "Search components and docs…",
            empty: "No results.",
            title: "Search",
          }}
        />
      )}
    </>
  );
}
