"use client";

import { AnimatePresence } from "motion/react";
import {
  Component,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import type { ReactNode } from "react";
import { Demo } from "@/components/docs/demo";
import { useWalkthrough } from "@/components/docs/use-walkthrough";
import { useDarkTheme } from "@/lib/use-dark-theme";
import { useReducedMotionPreference } from "@/lib/use-reduced-motion";
import { isQuickViewOpen, subscribeQuickViewOpen } from "./quick-view-store";
import { contentSize, fitCardScale, THUMBNAIL_STAGE } from "./thumbnail-fit";
import { loadSnapshot } from "./thumbnail-snapshot";

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

declare global {
  interface Window {
    __uilabThumbnails?: Record<
      string,
      Partial<Record<"dark" | "light", { video: string; poster: string }>>
    >;
  }
}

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

const isNode = (target: EventTarget | null): target is Node =>
  !!target && "nodeType" in target;

/** How long the pointer rests on a card before its walkthrough lets go. */
const HOLD = 300;
/** How long a finished walkthrough stays on its last frame before it starts over. */
const REST_BETWEEN = 2800;

/**
 * The preview's own demo, scaled down. It runs while the card rests near the
 * viewport; prerendered markup stands in otherwise, including during a scroll.
 */
function LiveComponentThumbnail({ slug, variant }: { slug: string; variant: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  // Pictures are cheap, so they go in well ahead and never wait for rest.
  const [ahead, setAhead] = useState(false);
  // True while this card's preview is open and has taken its place.
  const [away, setAway] = useState(false);
  const [snapshot, setSnapshot] = useState<string | null>();
  // The pointer has rested on the card (or focus is in it): the walkthrough
  // gives way to the still start state a person can look at.
  const [held, setHeld] = useState(false);
  const [cycle, setCycle] = useState(0);
  // Cards follow the device's motion preference as it changes.
  const reduced = useReducedMotionPreference();
  const cursorHost = useRef<HTMLDivElement>(null);
  const remount = useCallback(() => setCycle((n) => n + 1), []);
  const walk = useWalkthrough({ slug, variant, stage, remount, cursorHost });
  const previewOpen = useSyncExternalStore(
    subscribeQuickViewOpen,
    isQuickViewOpen,
    () => false,
  );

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
    const observer = new MutationObserver(() => setAway(card.hasAttribute("data-away")));
    observer.observe(card, { attributeFilter: ["data-away"] });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const card = ref.current?.closest("li");
    if (!card) {
      return;
    }
    let timer = 0;
    const rest = (event: PointerEvent) => {
      // The walkthrough's own ghost cursor dispatches untrusted pointer events.
      if (!event.isTrusted || event.pointerType !== "mouse") {
        return;
      }
      clearTimeout(timer);
      timer = window.setTimeout(() => setHeld(true), HOLD);
    };
    const leave = () => {
      clearTimeout(timer);
      setHeld(false);
    };
    const pointerOut = (event: PointerEvent) => {
      if (!event.isTrusted) {
        return;
      }
      const next = event.relatedTarget;
      if (isNode(next) && card.contains(next)) {
        return;
      }
      leave();
    };
    // Keyboard focus on the card itself, not the walkthrough moving about in it.
    const focus = () => {
      const link = card.querySelector("a");
      if (link && document.activeElement === link && link.matches(":focus-visible")) {
        setHeld(true);
      }
    };
    // Moving is not resting: each move starts the hold timer over. pointerout
    // bubbles from whichever part of the card the pointer was over.
    card.addEventListener("pointermove", rest);
    card.addEventListener("pointerout", pointerOut);
    card.addEventListener("focusin", focus);
    card.addEventListener("focusout", leave);
    return () => {
      clearTimeout(timer);
      card.removeEventListener("pointermove", rest);
      card.removeEventListener("pointerout", pointerOut);
      card.removeEventListener("focusin", focus);
      card.removeEventListener("focusout", leave);
    };
  }, []);

  const live = near && !away && !previewOpen && !reduced;
  const wantPlay = live && !held;

  // The demo mounts with `autoplay` on, so the run only has to be started.
  const { begin, forget, playing } = walk;
  useEffect(() => {
    if (wantPlay) {
      begin();
    } else {
      forget();
    }
  }, [wantPlay, begin, forget]);

  // Then it rests on its last frame, and goes round again.
  useEffect(() => {
    if (!wantPlay || playing) {
      return;
    }
    const timer = window.setTimeout(() => {
      remount();
      begin();
    }, REST_BETWEEN);
    return () => clearTimeout(timer);
  }, [wantPlay, playing, remount, begin]);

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
      data-picture=""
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
      data-walkthrough-playing={playing ? "" : undefined}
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
          {live ? (
            <KeepPicture picture={picture}>
              <AnimatePresence initial={false}>
                <Demo
                  key={`demo-${cycle}-${wantPlay}`}
                  slug={slug}
                  variant={variant}
                  autoplay={wantPlay}
                  fallback={picture}
                />
              </AnimatePresence>
            </KeepPicture>
          ) : (
            picture
          )}
          <div
            ref={cursorHost}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 overflow-hidden"
          />
        </div>
      )}
    </div>
  );
}

/** The baked card playback: no component code, just a poster or a looping video. */
function BakedComponentThumbnail({ slug, eager }: { slug: string; eager?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  const [unlocked, setUnlocked] = useState(false);
  const [failed, setFailed] = useState(false);
  const reduced = useReducedMotionPreference();
  const dark = useDarkTheme();
  const previewOpen = useSyncExternalStore(
    subscribeQuickViewOpen,
    isQuickViewOpen,
    () => false,
  );

  useEffect(() => {
    const frame = ref.current;
    if (!frame) {
      return;
    }
    const mount = () => {
      setNear(true);
      setUnlocked(true);
    };
    const unmount = () => setNear(false);
    const observer = new IntersectionObserver(
      (entries) => {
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

  const theme = dark ? "dark" : "light";
  const media =
    typeof window === "undefined" ? undefined : window.__uilabThumbnails?.[slug]?.[theme];
  const poster = media?.poster ?? `/thumbnails/${slug}.${theme}.webp`;
  const video = media?.video ?? `/thumbnails/${slug}.${theme}.mp4`;
  const active = near && !reduced && !previewOpen && !failed;

  return (
    <div
      ref={ref}
      aria-hidden="true"
      inert
      data-entrance="off"
      className="pointer-events-none relative h-full w-full overflow-hidden select-none [content-visibility:auto]"
    >
      {active ? (
        <video
          key={theme}
          data-baked-video=""
          className="absolute inset-0 h-full w-full object-cover"
          src={video}
          poster={poster}
          autoPlay
          muted
          loop
          playsInline
          preload="auto"
          onError={() => setFailed(true)}
        />
      ) : (
        <img
          key={theme}
          data-baked-poster=""
          className="absolute inset-0 h-full w-full object-cover"
          src={eager || unlocked ? poster : undefined}
          data-src={poster}
          alt=""
          loading={near ? "eager" : "lazy"}
          decoding="async"
        />
      )}
    </div>
  );
}

const query = () =>
  typeof window === "undefined"
    ? new URLSearchParams()
    : new URLSearchParams(window.location.search);

export function ComponentThumbnail({
  slug,
  variant,
  eager,
}: {
  slug: string;
  variant: string;
  eager?: boolean;
}) {
  const params = query();
  // The bake harness records production pages with live demos. Development keeps
  // them live too because its videos belong to the last production build.
  const live =
    params.get("bake") === slug || (import.meta.env.DEV && !params.has("baked"));
  return live ? (
    <LiveComponentThumbnail slug={slug} variant={variant} />
  ) : (
    <BakedComponentThumbnail slug={slug} eager={eager} />
  );
}
