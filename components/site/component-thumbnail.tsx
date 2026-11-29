"use client";

import { useEffect, useRef, useState } from "react";
import { Demo } from "@/components/docs/demo";
import { loadSnapshot } from "./thumbnail-snapshot";

const STAGE = 600;

const queue = new Set<() => void>();
let flushing = false;

// Cards enqueue in document order on mount, so everything is inserted during
// the idle time before the user first scrolls — there is nothing left to do
// mid-scroll. One insertion per macrotask: each costs only a few milliseconds
// and yielding between them keeps frames free.
function enqueueMount(mount: () => void) {
  queue.add(mount);
  if (flushing) {
    return;
  }
  flushing = true;
  const drain = () => {
    const next = queue.values().next().value;
    if (!next) {
      flushing = false;
      return;
    }
    queue.delete(next);
    next();
    setTimeout(drain, 0);
  };
  setTimeout(drain, 0);
}

function cancelMount(mount: () => void) {
  queue.delete(mount);
}

/** Prerendered markup scaled down; the real component stands in if it is missing. */
export function ComponentThumbnail({ slug, variant }: { slug: string; variant: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [mounted, setMounted] = useState(false);
  const [snapshot, setSnapshot] = useState<string | null>(null);
  const [liveFallback, setLiveFallback] = useState(false);

  // react-doctor-disable-next-line react-doctor/no-fetch-in-effect
  useEffect(() => {
    if (mounted) {
      return;
    }
    const mount = () => {
      void loadSnapshot(slug).then((html) => {
        if (html === null) {
          setLiveFallback(true);
        } else {
          setSnapshot(html);
        }
        setMounted(true);
      });
    };
    enqueueMount(mount);
    return () => cancelMount(mount);
  }, [mounted, slug]);

  // Fit the demo inside the card both ways, then center it.
  useEffect(() => {
    const frame = ref.current;
    if (!frame || !mounted) {
      return;
    }
    const fit = () => {
      const width = (frame.clientWidth - 32) / STAGE;
      const height = stage.current
        ? (frame.clientHeight - 32) / Math.max(stage.current.offsetHeight, 1)
        : 1;
      if (stage.current) {
        stage.current.style.transform = `translate(-50%, -50%) scale(${Math.min(1, width, height)})`;
      }
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(frame);
    if (stage.current) {
      observer.observe(stage.current);
    }
    return () => observer.disconnect();
  }, [mounted, snapshot, liveFallback]);

  const staticMarkup = snapshot ? (
    <div className="contents" dangerouslySetInnerHTML={{ __html: snapshot }} />
  ) : null;

  return (
    <div
      ref={ref}
      aria-hidden="true"
      inert
      data-entrance="off"
      className="pointer-events-none relative h-full w-full overflow-hidden select-none [content-visibility:auto]"
    >
      {mounted && (
        <div
          ref={stage}
          className="absolute top-1/2 left-1/2 flex justify-center"
          style={{
            width: STAGE,
            transform: "translate(-50%, -50%) scale(0.5)",
            transformOrigin: "50% 50%",
          }}
        >
          {liveFallback ? (
            <Demo slug={slug} variant={variant} thumbnail fallback={staticMarkup} />
          ) : (
            staticMarkup
          )}
        </div>
      )}
    </div>
  );
}
