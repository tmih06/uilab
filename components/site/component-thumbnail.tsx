"use client";

import { AnimatePresence } from "motion/react";
import { Component, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { Demo } from "@/components/docs/demo";
import { contentSize, THUMBNAIL_STAGE } from "./thumbnail-fit";
import { loadSnapshot } from "./thumbnail-snapshot";

const queue = new Set<() => void>();
let flushing = false;

// One demo per macrotask: a row of cards arrives together, and mounting them at
// once would hold up a whole scroll frame.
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
 * The preview's own demo, scaled down. It runs while the card is near the
 * viewport and shown; prerendered markup stands in otherwise.
 */
export function ComponentThumbnail({ slug, variant }: { slug: string; variant: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  // True while this card's preview is open and has taken its place.
  const [away, setAway] = useState(false);
  const [snapshot, setSnapshot] = useState<string | null>();

  useEffect(() => {
    const frame = ref.current;
    if (!frame) {
      return;
    }
    const mount = () => setNear(true);
    const observer = new IntersectionObserver(
      (entries) => {
        // The last entry is the current one when several arrive together.
        if (entries.at(-1)?.isIntersecting) {
          enqueueMount(mount);
        } else {
          queue.delete(mount);
          setNear(false);
        }
      },
      { rootMargin: "200px" },
    );
    observer.observe(frame);
    return () => {
      observer.disconnect();
      queue.delete(mount);
    };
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
    if (near && snapshot === undefined) {
      void loadSnapshot(slug).then(setSnapshot);
    }
  }, [near, slug, snapshot]);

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
      const scale = Math.min(
        1,
        (frame.clientWidth - 32) / width,
        (frame.clientHeight - 32) / height,
      );
      inner.style.transform = `translate(-50%, -50%) scale(${scale})`;
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(frame);
    observer.observe(inner);
    // A demo can change width without changing the stage's size.
    const changes = new MutationObserver(fit);
    changes.observe(inner, { childList: true, subtree: true });
    return () => {
      observer.disconnect();
      changes.disconnect();
    };
  }, [ready]);

  const picture = snapshot ? (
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
