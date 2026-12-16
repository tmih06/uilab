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
import type { eventWithTime, Replayer } from "rrweb";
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
      { events: string; scale: number; cx: number; cy: number }
    >;
  }
}

const queue = new Set<() => void>();
const cheapTasks = new WeakSet<() => void>();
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
function enqueue(task: () => void, cheap = false) {
  if (cheap) {
    cheapTasks.add(task);
  }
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
    // Removing a player is cheap and, during a fast jump, there are far more
    // removals than arrivals. Do all of those first so offscreen iframes do not
    // keep animating behind a long queue of new cards.
    let expensive: (() => void) | undefined;
    for (const task of queue) {
      if (cheapTasks.has(task)) {
        queue.delete(task);
        task();
      } else if (!expensive) {
        expensive = task;
      }
    }
    if (expensive) {
      queue.delete(expensive);
      expensive();
    }
    if (queue.size === 0) {
      flushing = false;
      return;
    }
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
  const bakeControlled =
    typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).has("bake");
  const wantPlay = live && !held && !bakeControlled;

  // The demo mounts with `autoplay` on, so the run only has to be started.
  const { begin, forget, playing, play } = walk;
  useEffect(() => {
    if (wantPlay) {
      begin();
    } else {
      forget();
    }
  }, [wantPlay, begin, forget]);

  // The baking harness starts the walkthrough itself, after the DOM recorder is ready.
  useEffect(() => {
    if (!bakeControlled) {
      return;
    }
    const start = () => play();
    document.documentElement.dataset.uilabBakeReady = "";
    window.addEventListener("uilab-bake-play", start);
    return () => {
      delete document.documentElement.dataset.uilabBakeReady;
      window.removeEventListener("uilab-bake-play", start);
    };
  }, [bakeControlled, play]);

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
                  autoplay={walk.autoplay}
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

const PLAYBACK_WIDTH = 640;
const PLAYBACK_HEIGHT = 400;

type SerializedPlaybackNode = {
  tagName?: string;
  attributes?: Record<string, string>;
  childNodes?: Array<SerializedPlaybackNode>;
};

const PLAYBACK_CACHE_LIMIT = 24;
const playbackEvents = new Map<string, Promise<Array<eventWithTime>>>();

const isPlaybackEvent = (value: unknown): value is eventWithTime =>
  typeof value === "object" &&
  value !== null &&
  "type" in value &&
  "timestamp" in value &&
  typeof value.type === "number" &&
  typeof value.timestamp === "number";

function loadPlaybackEvents(url: string) {
  const cached = playbackEvents.get(url);
  if (cached) {
    // Refresh the entry: parsed event trees are large, so only the most recent
    // few screens of them stay in memory.
    playbackEvents.delete(url);
    playbackEvents.set(url, cached);
    return cached;
  }
  const events = fetch(url)
    .then((response) => {
      if (!response.ok) {
        throw new Error(`playback events missing: ${response.status}`);
      }
      return response.text().then((text) => {
        const stylesheet = document
          .querySelector<HTMLLinkElement>('link[rel="stylesheet"]')
          ?.getAttribute("href");
        const value: unknown = JSON.parse(
          stylesheet ? text.replaceAll("/__uilab-playback.css", stylesheet) : text,
        );
        if (!Array.isArray(value) || !value.every(isPlaybackEvent)) {
          throw new Error("playback events are not an event array");
        }
        return value;
      });
    })
    .catch((error: unknown) => {
      playbackEvents.delete(url);
      throw error;
    });
  playbackEvents.set(url, events);
  const oldest = playbackEvents.keys().next().value;
  if (playbackEvents.size > PLAYBACK_CACHE_LIMIT && oldest) {
    playbackEvents.delete(oldest);
  }
  return events;
}

const isFullSnapshot = (
  event: eventWithTime | undefined,
): event is eventWithTime & { data: { node: SerializedPlaybackNode } } =>
  !!event && (event.type as number) === 2 && typeof event.data === "object";

/** The same DOM stream rethemes because the components are colored by CSS variables. */
function themedPlayback(events: Array<eventWithTime>, dark: boolean) {
  const copy = structuredClone(events);
  const full = copy.find(isFullSnapshot);
  const visit = (node: SerializedPlaybackNode) => {
    if (node.tagName === "html" && node.attributes) {
      const classes = new Set(
        (node.attributes.class ?? "")
          .split(/\s+/)
          .filter((part) => part && part !== "dark" && part !== "light"),
      );
      classes.add(dark ? "dark" : "light");
      node.attributes.class = [...classes].join(" ");
    }
    node.childNodes?.forEach(visit);
  };
  if (full) {
    visit(full.data.node);
  }
  return copy;
}

/**
 * The baked card playback: no component code or video decoding, just the
 * recorded DOM stream replaying inside an inert iframe. The prerendered snapshot
 * underneath gives the card its first paint and its reduced-motion state.
 */
function BakedComponentThumbnail({ slug, eager }: { slug: string; eager?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const playerRoot = useRef<HTMLDivElement>(null);
  const player = useRef<Replayer | null>(null);
  const [near, setNear] = useState(false);
  const [unlocked, setUnlocked] = useState(false);
  const [failed, setFailed] = useState(false);
  const [snapshot, setSnapshot] = useState<string | null>();
  const [frameScale, setFrameScale] = useState(0);
  const [playbackReady, setPlaybackReady] = useState(false);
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
    const mount = () => setNear(true);
    const unmount = () => setNear(false);
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.at(-1)?.isIntersecting) {
          queue.delete(unmount);
          enqueue(mount);
        } else {
          queue.delete(mount);
          enqueue(unmount, true);
        }
      },
      // Playback starts only at the edge of the viewport. Starting rows far
      // ahead costs renderer time in every offscreen iframe.
      { rootMargin: "0px" },
    );
    observer.observe(frame);
    return () => {
      observer.disconnect();
      queue.delete(mount);
      queue.delete(unmount);
    };
  }, []);

  useEffect(() => {
    // Assets are small enough to fetch a little ahead, even though playback
    // itself waits for the viewport. Observe the card because content-visibility
    // can hide the frame inside it from intersection measurements.
    const card = ref.current?.closest("li");
    if (!card) {
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setUnlocked(true);
          observer.disconnect();
        }
      },
      { rootMargin: "200px" },
    );
    observer.observe(card);
    return () => observer.disconnect();
  }, []);

  useIsomorphicLayoutEffect(() => {
    const frame = ref.current;
    if (!frame) {
      return;
    }
    const measure = () => setFrameScale(frame.clientWidth / PLAYBACK_WIDTH);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(frame);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if ((eager || unlocked) && snapshot === undefined) {
      void loadSnapshot(slug).then(setSnapshot);
    }
  }, [eager, unlocked, slug, snapshot]);

  const media =
    typeof window === "undefined" ? undefined : window.__uilabThumbnails?.[slug];
  const eventsUrl = media?.events ?? `/thumbnails/${slug}.events.json`;
  const fit = media ?? { events: eventsUrl, scale: 0.6, cx: 400, cy: 200 };
  const active = near && !reduced && !previewOpen && !failed && frameScale > 0;

  useEffect(() => {
    const root = playerRoot.current;
    if (!active || !root) {
      return;
    }
    let cancelled = false;
    let restart = 0;
    setPlaybackReady(false);

    void (async () => {
      try {
        const [{ Replayer: RrwebReplayer }, events] = await Promise.all([
          import("rrweb"),
          loadPlaybackEvents(eventsUrl),
        ]);
        if (cancelled || !playerRoot.current) {
          return;
        }
        const replayer = new RrwebReplayer(themedPlayback(events, dark), {
          root: playerRoot.current,
          speed: 1,
          skipInactive: false,
          mouseTail: false,
          showWarning: false,
          showDebug: false,
          triggerFocus: true,
          UNSAFE_replayCanvas: true,
        });
        if (cancelled) {
          replayer.destroy();
          return;
        }
        player.current = replayer;
        replayer.on("finish", () => {
          restart = window.setTimeout(() => replayer.play(0), REST_BETWEEN);
        });
        replayer.play();
        setPlaybackReady(true);
      } catch {
        if (!cancelled) {
          setFailed(true);
        }
      }
    })();

    return () => {
      cancelled = true;
      clearTimeout(restart);
      player.current?.destroy();
      player.current = null;
      setPlaybackReady(false);
    };
  }, [active, eventsUrl, dark]);

  const scale = frameScale || 1;
  return (
    <div
      ref={ref}
      aria-hidden="true"
      inert
      data-entrance="off"
      className="pointer-events-none relative h-full w-full overflow-hidden select-none [content-visibility:auto]"
    >
      <div
        className="absolute top-0 left-0 origin-top-left"
        style={{
          width: PLAYBACK_WIDTH,
          height: PLAYBACK_HEIGHT,
          transform: `scale(${scale})`,
        }}
      >
        {snapshot && !playbackReady && (
          <div
            data-baked-picture=""
            className="absolute top-1/2 left-1/2 flex justify-center px-4"
            style={{
              width: THUMBNAIL_STAGE,
              transformOrigin: "0 0",
              transform: `translate(${-fit.cx * fit.scale}px, ${-fit.cy * fit.scale}px) scale(${fit.scale})`,
            }}
          >
            <div
              data-picture=""
              className="contents [&_*]:animate-none!"
              dangerouslySetInnerHTML={{ __html: snapshot }}
            />
          </div>
        )}
        <div
          ref={playerRoot}
          data-baked-playback=""
          className="absolute inset-0 overflow-hidden [&_.replayer-mouse]:hidden"
        />
      </div>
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
  // them live too because baked playbacks belong to the last production build.
  const live =
    params.get("bake") === slug || (import.meta.env.DEV && !params.has("baked"));
  return live ? (
    <LiveComponentThumbnail slug={slug} variant={variant} />
  ) : (
    <BakedComponentThumbnail slug={slug} eager={eager} />
  );
}
