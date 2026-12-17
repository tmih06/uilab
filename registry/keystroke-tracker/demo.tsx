"use client";

import { KeystrokeTracker } from "./keystroke-tracker";
import type { Keystroke } from "./keystroke-tracker";

const demoKeystrokes: ReadonlyArray<Keystroke> = [
  {
    id: "demo-mod-k",
    keys: "mod+k",
    key: "k",
    code: "KeyK",
    repeat: false,
    at: 0,
  },
  {
    id: "demo-enter",
    keys: "enter",
    key: "Enter",
    code: "Enter",
    repeat: false,
    at: 1,
  },
];

export default function KeystrokeTrackerDemo({ variant }: { variant?: string }) {
  if (variant === "Skeleton") {
    return <KeystrokeTracker position="inline" loading skeleton={{ count: 3 }} />;
  }
  return <KeystrokeTracker position="inline" defaultValue={demoKeystrokes} />;
}
