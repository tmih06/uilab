"use client";

import { SidebarNav as SidebarNavigation } from "@/components/ui/sidebar-nav";
import type { SidebarNavGroup } from "@/components/ui/sidebar-nav";
import { docsPages, entriesByCategory } from "@/lib/catalog";
import { usePathname } from "@/lib/navigation";

const catalogGroups = entriesByCategory();

const groups: Array<SidebarNavGroup> = [
  {
    id: "getting-started",
    title: "Getting started",
    links: docsPages.map((page) => ({
      id: page.href,
      href: page.href,
      label: page.name,
    })),
  },
  ...catalogGroups.map((group) => ({
    id: group.id,
    title: group.name,
    count: group.entries.length,
    links: group.entries.map((entry) => ({
      id: entry.slug,
      href: `/components/${entry.slug}`,
      label: entry.name,
      badge: entry.status === "planned" ? "Soon" : undefined,
    })),
  })),
];

export function SidebarNav({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <SidebarNavigation
      groups={groups}
      currentPath={pathname}
      storageKey="sidebar:collapsed"
      onNavigate={onNavigate}
    />
  );
}
