"use client";

import { useEffect, useRef } from "react";
import { StatusPill } from "@/components/ui/status-pill";

/** Frames per second of the page, read twice a second while a preview is open. */
export function FpsMeter() {
  const readout = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    let frames = 0;
    let since = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      frames += 1;
      if (now - since >= 500) {
        // Written straight to the page: a re-render would cost frames of its own.
        if (readout.current) {
          readout.current.textContent = `${Math.round((frames * 1000) / (now - since))} fps`;
        }
        frames = 0;
        since = now;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <StatusPill size="sm" className="font-mono tabular-nums" aria-hidden="true">
      <span ref={readout} data-testid="fps">
        – fps
      </span>
    </StatusPill>
  );
}
