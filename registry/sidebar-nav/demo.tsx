"use client";

import { SidebarNav } from "@/components/ui/sidebar-nav";

const groups = [
  {
    id: "start",
    title: "Getting started",
    links: [
      { id: "intro", href: "/components", label: "Introduction" },
      { id: "install", href: "/docs/installation", label: "Installation" },
    ],
  },
  {
    id: "foundations",
    title: "Foundations",
    count: 4,
    links: [
      { id: "surface", href: "/components/surface", label: "Surface" },
      { id: "button", href: "/components/action-button", label: "Action Button" },
      { id: "tabs", href: "/components/tab-panels", label: "Tab Panels", badge: "New" },
    ],
  },
];

export default function SidebarNavDemo() {
  return (
    <div className="w-56">
      <SidebarNav
        groups={groups}
        currentPath="/components/action-button"
        storageKey="sidebar-nav-demo"
      />
    </div>
  );
}
