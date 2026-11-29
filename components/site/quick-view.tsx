"use client";

import { useEffect, useState } from "react";
import type { QuickViewTarget } from "./quick-view-dialog";
import { connectQuickView, preloadQuickView, QuickViewDialog } from "./quick-view-store";

/** Holds the open preview apart from the grid, so opening one re-renders no cards. */
export function QuickViewHost() {
  const [target, setTarget] = useState<QuickViewTarget>();

  useEffect(() => {
    const disconnect = connectQuickView(setTarget);
    // Touch screens never hover, so also fetch the dialog once the page has settled.
    const idle = window.setTimeout(preloadQuickView, 1500);
    return () => {
      disconnect();
      window.clearTimeout(idle);
    };
  }, []);

  return target ? <QuickViewDialog key={target.id} target={target} /> : null;
}
