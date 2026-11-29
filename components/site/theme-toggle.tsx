"use client";

import { Moon, Sun } from "@phosphor-icons/react";
import type { MouseEvent } from "react";
import { IconButton } from "@/components/ui/action-button";

function withoutCssTransitions(mutate: () => void) {
  const style = document.createElement("style");
  style.textContent = "*,*::before,*::after{transition:none!important}";
  document.head.append(style);
  mutate();
  void document.documentElement.offsetWidth;
  style.remove();
  void document.documentElement.offsetWidth;
}

function toggleTheme() {
  const root = document.documentElement;
  const next = root.classList.contains("dark") ? "light" : "dark";
  crossFade(() => {
    root.classList.toggle("dark", next === "dark");
    try {
      localStorage.setItem("theme", next);
    } catch {
      // Storage can be blocked; the theme still applies for this session.
    }
  });
}

/** Cross-fade where supported; instant swap otherwise or with reduced motion. */
export function crossFade(change: () => void) {
  const apply = () => withoutCssTransitions(change);
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!reduce && "startViewTransition" in document) {
    document.startViewTransition(apply);
  } else {
    apply();
  }
}

export function ThemeToggle({
  label = "Toggle color theme",
  onClick = toggleTheme,
}: {
  label?: string;
  /** Replaces the page-wide toggle, e.g. for a single preview. */
  onClick?: (event: MouseEvent<HTMLButtonElement>) => void;
}) {
  // One button per theme, so CSS shows the right icon before any script runs.
  return (
    <>
      <IconButton
        icon={Sun}
        label={label}
        onClick={onClick}
        className="hidden dark:inline-flex"
      />
      <IconButton icon={Moon} label={label} onClick={onClick} className="dark:hidden" />
    </>
  );
}
