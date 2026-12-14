"use client";

import { AnimatePresence } from "motion/react";
import { Component, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { Demo } from "@/components/docs/demo";
import { contentSize, THUMBNAIL_STAGE } from "./thumbnail-fit";
import { loadSnapshot } from "./thumbnail-snapshot";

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

  // The preview marks the card it came from. Two copies of a demo would share
  // what is global to it, such as toasts.
  useEffect(() => {
    const card = ref.current?.closest("li");
    if (!card) {
      return;
    }
    const observer = new MutationObserver(() =>
      setAway(card.hasAttribute("data-placeholder")),
    );
    observer.observe(card, { attributeFilter: ["data-placeholder"] });
    return () => observer.disconnect();
  }, []);

  // react-doctor-disable-next-line react-doctor/no-fetch-in-effect
  useEffect(() => {
    if ((ahead || near) && snapshot === undefined) {
      void loadSnapshot(slug).then(setSnapshot);
    }
  }, [ahead, near, slug, snapshot]);

  const ready = snapshot !== undefined;

  // Fit the component inside the card both ways, then center it.
  useEffect(() => {
    const frame = ref.current;
    const inner = stage.current;
    if (!frame || !inner) {
      return;
    }
    const fit = () => {
      const { width, height } = contentSize(inner);
      const availW = frame.clientWidth - 32;
      const availH = frame.clientHeight - 32;
      const widthScale = availW / width;
      // Tall demos fit by width and crop top and bottom at a readable size
      // rather than shrinking their text to a few pixels; small ones (a lone
      // trigger) scale up so the card still shows what they are.
      const scale =
        height * widthScale > availH
          ? Math.min(widthScale, 1)
          : Math.min(widthScale, availH / height, 1.5);
      inner.style.transform = `translate(-50%, -50%) scale(${scale})`;
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(frame);
    observer.observe(inner);
    // A demo can change width without changing the stage's size. Measuring forces
    // layout, so a burst of changes is measured once, in the next frame.
    let pending = 0;
    const changes = new MutationObserver(() => {
      pending ||= requestAnimationFrame(() => {
        pending = 0;
        fit();
      });
    });
    changes.observe(inner, { childList: true, subtree: true });
    return () => {
      cancelAnimationFrame(pending);
      observer.disconnect();
      changes.disconnect();
    };
  }, [ready]);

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
            transform: "translate(-50%, -50%) scale(0.5)",
            transformOrigin: "50% 50%",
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
