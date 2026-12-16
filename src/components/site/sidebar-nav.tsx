"use client";

import { SidebarNav as SidebarNavigation } from "@/components/ui/sidebar-nav";
import type { SidebarNavGroup } from "@/components/ui/sidebar-nav";
import { docsPages, entriesByCategory, getTag } from "@/lib/catalog";
import { matchesCommandQuery } from "@/lib/command-search";
import { usePathname } from "@/lib/navigation";

/**
 * The site navigation groups, optionally narrowed by a filter query
 * (the mobile drawer's quick filter). Matching is token-aware across
 * name, description, category and tag names, like the command picker.
 */
function filteredGroups(query: string): Array<SidebarNavGroup> {
  const filtering = query.trim().length > 0;
  const matches = (texts: Array<string>) =>
    !filtering || matchesCommandQuery({ label: texts.join(" ") }, query);

  const docsLinks = docsPages
    .filter((page) => matches([page.name, "docs"]))
    .map((page) => ({ id: page.href, href: page.href, label: page.name }));
  const groups: Array<SidebarNavGroup> = [];
  if (docsLinks.length > 0) {
    groups.push({ id: "getting-started", title: "Getting started", links: docsLinks });
  }
  for (const group of entriesByCategory()) {
    const links = group.entries
      .filter((entry) =>
        matches([
          entry.name,
          entry.description,
          group.name,
          entry.slug,
          ...entry.tags.map((id) => getTag(id).name),
        ]),
      )
      .map((entry) => ({
        id: entry.slug,
        href: `/components/${entry.slug}`,
        label: entry.name,
        badge: entry.status === "planned" ? "Soon" : undefined,
      }));
    if (links.length > 0) {
      groups.push({ id: group.id, title: group.name, count: links.length, links });
    }
  }
  return groups;
}

export function SidebarNav({
  onNavigate,
  query = "",
}: {
  onNavigate?: () => void;
  /** Filter text from the mobile drawer; empty shows every group. */
  query?: string;
}) {
  const pathname = usePathname();
  const groups = filteredGroups(query);
  if (query.trim() && groups.length === 0) {
    return (
      <p className="px-3 py-2 text-sm text-muted-foreground">
        No results for &ldquo;{query.trim()}&rdquo;.
      </p>
    );
  }
  return (
    <SidebarNavigation
      groups={groups}
      currentPath={pathname}
      // While filtering, groups use their own collapsed memory (starting
      // fully open) so a collapse saved on the desktop sidebar can never
      // hide the very results the filter just found.
      storageKey={query.trim() ? "sidebar:collapsed:filtered" : "sidebar:collapsed"}
      onNavigate={onNavigate}
    />
  );
}
