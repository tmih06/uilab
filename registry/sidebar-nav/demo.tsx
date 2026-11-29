"use client";

import { SidebarNav } from "@/components/ui/sidebar-nav";
import type { SidebarNavGroup } from "@/components/ui/sidebar-nav";

const groups: Array<SidebarNavGroup> = [
  {
    id: "start",
    title: "Getting started",
    links: [
      { id: "intro", href: "/components", label: "Introduction" },
      { id: "installation", href: "/docs/installation", label: "Installation" },
      { id: "about", href: "/about", label: "About" },
    ],
  },
  {
    id: "foundations",
    title: "Foundations",
    count: 4,
    links: [
      { id: "surface", href: "/components/surface", label: "Surface" },
      { id: "action-button", href: "/components/action-button", label: "Action Button" },
      { id: "tab-panels", href: "/components/tab-panels", label: "Tab Panels" },
      {
        id: "sidebar-nav",
        href: "/components/sidebar-nav",
        label: "Sidebar Nav",
        badge: "New",
      },
    ],
  },
  {
    id: "conversation",
    title: "Conversation",
    count: 3,
    links: [
      { id: "chat-thread", href: "/components/chat-thread", label: "Chat Thread" },
      {
        id: "agent-composer",
        href: "/components/agent-composer",
        label: "Agent Composer",
      },
      { id: "message-log", href: "/components/message-log", label: "Message Log" },
    ],
  },
  {
    id: "charts",
    title: "Charts",
    count: 3,
    links: [
      { id: "stat-grid", href: "/components/stat-grid", label: "Stat Grid" },
      { id: "tick-gauge", href: "/components/tick-gauge", label: "Tick Gauge" },
      {
        id: "radar-chart",
        href: "/components/radar-chart",
        label: "Radar Chart",
        badge: "Soon",
      },
    ],
  },
];

export default function SidebarNavDemo() {
  return (
    <div className="w-full max-w-60">
      <SidebarNav
        groups={groups}
        currentPath="/components/sidebar-nav"
        storageKey="sidebar-nav-demo"
      />
    </div>
  );
}
