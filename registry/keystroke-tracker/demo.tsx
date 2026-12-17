"use client";

import { KeystrokeTracker } from "./keystroke-tracker";

export default function KeystrokeTrackerDemo({ variant }: { variant?: string }) {
  if (variant === "Window") {
    return <KeystrokeTracker capture="window" maxKeys={10} />;
  }
  if (variant === "Skeleton") {
    return <KeystrokeTracker loading skeleton={{ count: 5 }} />;
  }
  return <KeystrokeTracker />;
}
