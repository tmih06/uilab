import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import "@/src/globals.css";
import { SidebarNav } from "@/registry/sidebar-nav/sidebar-nav";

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
    count: 3,
    links: [
      { id: "surface", href: "/components/surface", label: "Surface" },
      { id: "button", href: "/components/action-button", label: "Action Button" },
      { id: "tabs", href: "/components/tab-panels", label: "Tab Panels", badge: "New" },
    ],
  },
  {
    id: "charts",
    title: "Charts",
    count: 2,
    links: [
      { id: "stat", href: "/components/stat-grid", label: "Stat Grid" },
      { id: "gauge", href: "/components/tick-gauge", label: "Tick Gauge", badge: "Soon" },
    ],
  },
];

function Harness() {
  const [path, setPath] = useState("/components/surface");
  return (
    <div style={{ display: "flex", gap: 24, padding: 16 }}>
      <div style={{ width: 240 }} id="nav-a">
        <SidebarNav
          groups={groups}
          currentPath={path}
          storageKey="harness-a"
          onNavigate={() => {
            (window as any).navigated = ((window as any).navigated ?? 0) + 1;
          }}
        />
      </div>
      <div style={{ width: 240 }} id="nav-b">
        <SidebarNav groups={groups} currentPath={path} storageKey="harness-a" />
      </div>
      <div style={{ width: 240 }} id="nav-c">
        <SidebarNav groups={groups} currentPath={path} />
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <button type="button" id="goto-surface" onClick={() => setPath("/components/surface")}>
          goto surface
        </button>
        <button type="button" id="goto-stat" onClick={() => setPath("/components/stat-grid")}>
          goto stat-grid
        </button>
        <button type="button" id="goto-none" onClick={() => setPath("/elsewhere")}>
          goto elsewhere
        </button>
      </div>
    </div>
  );
}

createRoot(document.getElementById("root")!).render(<Harness />);
