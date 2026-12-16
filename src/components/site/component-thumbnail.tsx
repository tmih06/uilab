"use client";

import { AnimatePresence } from "motion/react";
import { Component, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { Demo } from "@/components/docs/demo";
import { contentSize, fitCardScale, THUMBNAIL_STAGE } from "./thumbnail-fit";
import { loadSnapshot } from "./thumbnail-snapshot";

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

const queue = new Set<() => void>();
let flushing = false;

/** How long the page must hold still before demos start or stop. */
const REST = 180;
let scrolled = 0;
if (typeof window !== "undefined") {
  window.addEventListener(
    "scroll",
    () => {
      scrolled = performance.now();
    },
    { capture: true, passive: true },
  );
}

// Starting or stopping a demo takes far longer than a frame, so none happens
// while the page scrolls. At rest they go one per macrotask, so input stays live.
function enqueue(task: () => void) {
  queue.add(task);
  if (flushing) {
    return;
  }
  flushing = true;
  const drain = () => {
    const moving = scrolled + REST - performance.now();
    if (moving > 0) {
      setTimeout(drain, moving);
      return;
    }
    const next = queue.values().next().value;
    if (!next) {
      flushing = false;
      return;
    }
    queue.delete(next);
    next();
    setTimeout(drain, 32);
  };
  setTimeout(drain, 32);
}

/** A demo that fails leaves its prerendered picture, not a broken home page. */
class KeepPicture extends Component<
  { picture: ReactNode; children: ReactNode },
  { failed: boolean }
> {
  override state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override render() {
    return this.state.failed ? this.props.picture : this.props.children;
  }
}

/**
 * The preview's own demo, scaled down. It runs while the card rests near the
 * viewport; prerendered markup stands in otherwise, including during a scroll.
 */
export function ComponentThumbnail({ slug, variant }: { slug: string; variant: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  // Pictures are cheap, so they go in well ahead and never wait for rest.
  const [ahead, setAhead] = useState(false);
  // True while this card's preview is open and has taken its place.
  const [away, setAway] = useState(false);
  const [snapshot, setSnapshot] = useState<string | null>();

  useEffect(() => {
    const frame = ref.current;
    if (!frame) {
      return;
    }
    const mount = () => setNear(true);
    const unmount = () => setNear(false);
    const observer = new IntersectionObserver(
      (entries) => {
        // The last entry is the current one when several arrive together.
        if (entries.at(-1)?.isIntersecting) {
          queue.delete(unmount);
          enqueue(mount);
        } else {
          queue.delete(mount);
          enqueue(unmount);
        }
      },
      { rootMargin: "200px" },
    );
    observer.observe(frame);
    return () => {
      observer.disconnect();
      queue.delete(mount);
      queue.delete(unmount);
    };
  }, []);

  useEffect(() => {
    // The card, not the frame: content-visibility hides what is inside an
    // offscreen card from observers, whatever their margin.
    const card = ref.current?.closest("li");
    if (!card) {
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setAhead(true);
          observer.disconnect();
        }
      },
      { rootMargin: "1200px" },
    );
    observer.observe(card);
    return () => observer.disconnect();
  }, []);

  // The preview marks the card once its live demo mounts, so two copies never
  // share global state (such as toasts) and the opening morph never stalls on
  // unmounting the card's live demo. Resuming goes through the scroll-rest
  // queue so closing a preview (or scrolling away) never stalls on remounting.
  useEffect(() => {
    const card = ref.current?.closest("li");
    if (!card) {
      return;
    }
    const resume = () => setAway(false);
    const observer = new MutationObserver(() => {
      if (card.hasAttribute("data-away")) {
        queue.delete(resume);
        setAway(true);
      } else {
        enqueue(resume);
      }
    });
    observer.observe(card, { attributeFilter: ["data-away"] });
    return () => {
      observer.disconnect();
      queue.delete(resume);
    };
  }, []);

  useEffect(() => {
    if ((ahead || near) && snapshot === undefined) {
      void loadSnapshot(slug).then(setSnapshot);
    }
  }, [ahead, near, slug, snapshot]);

  const ready = snapshot !== undefined;

  // Fit the component whole inside the card and center on its painted bounds.
  useIsomorphicLayoutEffect(() => {
    const frame = ref.current;
    const inner = stage.current;
    if (!frame || !inner) {
      return;
    }
    const fit = () => {
      if (!frame.clientWidth || !frame.clientHeight) {
        return;
      }
      const { x, y, width, height } = contentSize(inner);
      const pad = 16;
      const availW = Math.max(1, frame.clientWidth - pad * 2);
      const availH = Math.max(1, frame.clientHeight - pad * 2);
      const scale = fitCardScale(width, height, availW, availH);
      const cx = x + width / 2;
      const cy = y + height / 2;
      inner.dataset.scale = String(scale);
      inner.dataset.cx = String(cx);
      inner.dataset.cy = String(cy);
      inner.dataset.w = String(width);
      inner.dataset.h = String(height);
      inner.style.transform = `translate(${-cx * scale}px, ${-cy * scale}px) scale(${scale})`;
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(frame);
    observer.observe(inner);
    // A demo can change bounds without changing the stage's size. Measuring forces
    // layout, so a burst of changes is measured once, in the next frame.
    let pending = 0;
    const schedule = () => {
      pending ||= requestAnimationFrame(() => {
        pending = 0;
        fit();
      });
    };
    const changes = new MutationObserver(schedule);
    changes.observe(inner, { childList: true, subtree: true });
    let cancelled = false;
    void document.fonts?.ready.then(() => {
      if (!cancelled) {
        schedule();
      }
    });
    return () => {
      cancelled = true;
      cancelAnimationFrame(pending);
      observer.disconnect();
      changes.disconnect();
    };
  }, [ready, near, away]);

  const picture = snapshot ? (
    // A picture holds still: its spinners and pulses would repaint every frame.
    <div
      className="contents [&_*]:animate-none!"
      dangerouslySetInnerHTML={{ __html: snapshot }}
    />
  ) : null;

  return (
    <div
      ref={ref}
      aria-hidden="true"
      inert
      data-entrance="off"
      className="pointer-events-none relative h-full w-full overflow-hidden select-none [content-visibility:auto]"
    >
      {ready && (
        <div
          ref={stage}
          className="absolute top-1/2 left-1/2 flex justify-center px-4"
          style={{
            width: THUMBNAIL_STAGE,
            transformOrigin: "0 0",
          }}
        >
          {near && !away ? (
            <KeepPicture picture={picture}>
              <AnimatePresence initial={false}>
                <Demo key="demo" slug={slug} variant={variant} fallback={picture} />
              </AnimatePresence>
            </KeepPicture>
          ) : (
            picture
          )}
        </div>
      )}
    </div>
  );
}
