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
import { PlaybackKeystrokes } from "@/components/docs/playback-keystrokes";
import { useWalkthrough } from "@/components/docs/use-walkthrough";
import { useHydrated } from "@/lib/component-utils";
import { useDarkTheme } from "@/lib/use-dark-theme";
import { useReducedMotionPreference } from "@/lib/use-reduced-motion";
import { cn } from "@/lib/utils";
import {
  cancelCleanup,
  cancelMount,
  enqueueCleanup,
  enqueueMount,
  observeIntersection,
  observeResize,
  pokePlayback,
  registerPlayer,
} from "./playback-scheduler";
import type { PlaybackHandle } from "./playback-scheduler";
import { isQuickViewOpen, subscribeQuickViewOpen } from "./quick-view-store";
import { contentSize, fitCardScale, THUMBNAIL_STAGE } from "./thumbnail-fit";
import { loadSnapshot } from "./thumbnail-snapshot";

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

export type BakedThemeMedia = {
  poster: string;
  video: string;
};

export type BakedThumbnailEntry = {
  dark: BakedThemeMedia;
  light: BakedThemeMedia;
  scale: number;
  cx: number;
  cy: number;
  w: number;
  h: number;
};

declare global {
  interface Window {
    __uilabThumbnails?: Record<string, BakedThumbnailEntry>;
  }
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
const REST_BETWEEN = 1600;

/**
 * The preview's own demo, scaled down. Used while baking production videos and
 * as the development fallback; mounts live React demos only for scheduled slots
 * and defers offscreen teardown until scroll settles.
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
  // Granted by the concurrency-capped scheduler when this card holds a play slot.
  const [scheduled, setScheduled] = useState(false);
  const [cycle, setCycle] = useState(0);
  // Cards follow the device's motion preference as it changes.
  const reduced = useReducedMotionPreference();
  const cursorHost = useRef<HTMLDivElement>(null);
  const handleRef = useRef<PlaybackHandle | null>(null);
  const remount = useCallback(() => setCycle((n) => n + 1), []);
  const walk = useWalkthrough({ slug, variant, stage, remount, cursorHost });
  const { begin, forget, playing, play } = walk;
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
    const stopObserving = observeIntersection(frame, "0px", (intersecting) => {
      if (intersecting) {
        cancelCleanup(unmount);
        enqueueMount(mount);
      } else {
        cancelMount(mount);
        handleRef.current?.unregister();
        handleRef.current = null;
        enqueueCleanup(unmount);
      }
    });
    return () => {
      stopObserving();
      cancelMount(mount);
      cancelCleanup(unmount);
    };
  }, []);

  useEffect(() => {
    // The card, not the frame: content-visibility hides what is inside an
    // offscreen card from observers, whatever their margin.
    const card = ref.current?.closest("li");
    if (!card) {
      return;
    }
    const stopObserving = observeIntersection(card, "1200px", (intersecting) => {
      if (intersecting) {
        setAhead(true);
        stopObserving();
      }
    });
    return stopObserving;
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
        cancelMount(resume);
        setAway(true);
      } else {
        enqueueMount(resume);
      }
    });
    observer.observe(card, { attributeFilter: ["data-away"] });
    return () => {
      observer.disconnect();
      cancelMount(resume);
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
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setHeld(true), HOLD);
    };
    const leave = () => {
      window.clearTimeout(timer);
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
    card.addEventListener("pointermove", rest);
    card.addEventListener("pointerout", pointerOut);
    card.addEventListener("focusin", focus);
    card.addEventListener("focusout", leave);
    return () => {
      window.clearTimeout(timer);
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
  const eligible = live && !held && !bakeControlled;

  useEffect(() => {
    const frame = ref.current;
    if (!eligible || !frame) {
      setScheduled(false);
      return;
    }
    // The scheduler granting or pausing a slot is the external event that
    // starts (fresh demo, then its walkthrough) or stops a run, so the
    // callbacks do it directly rather than an effect reacting to `scheduled`.
    const handle = registerPlayer({
      element: frame,
      play: () => {
        setScheduled(true);
        remount();
        begin();
      },
      pause: () => {
        setScheduled(false);
        forget();
      },
    });
    handleRef.current = handle;
    return () => {
      handle.unregister();
      handleRef.current = null;
      setScheduled(false);
      forget();
    };
  }, [eligible, remount, begin, forget]);

  const wantPlay = eligible && scheduled;
  const mountDemo = bakeControlled ? live : wantPlay;

  // The baking harness starts the walkthrough itself, after the recorder is ready.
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

  // Once a live run finishes, yield the slot so another visible card can play
  // while this one rests on its last frame.
  const wasPlaying = useRef(false);
  useEffect(() => {
    if (playing) {
      wasPlaying.current = true;
      return;
    }
    if (wasPlaying.current && wantPlay) {
      wasPlaying.current = false;
      setScheduled(false);
      handleRef.current?.yieldSlot(REST_BETWEEN);
    } else {
      wasPlaying.current = false;
    }
  }, [playing, wantPlay]);

  useEffect(() => {
    if ((ahead || near) && snapshot === undefined) {
      void loadSnapshot(slug).then(setSnapshot);
    }
  }, [ahead, near, slug, snapshot]);

  const ready = snapshot !== undefined;

  // Fit the component whole inside the card and center on its painted bounds.
  // Measure only on mount, container resize, font load, and when the lazy demo
  // replaces its static picture — never on every animation mutation.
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
    let pending = 0;
    const schedule = () => {
      pending ||= requestAnimationFrame(() => {
        pending = 0;
        fit();
      });
    };
    const stopResize = observeResize(frame, schedule);
    let changes: MutationObserver | undefined;
    if (
      mountDemo &&
      (!inner.firstElementChild || inner.querySelector("[data-picture], [data-fallback]"))
    ) {
      changes = new MutationObserver(() => {
        if (
          inner.firstElementChild &&
          !inner.querySelector("[data-picture], [data-fallback]")
        ) {
          changes?.disconnect();
          changes = undefined;
          schedule();
        }
      });
      changes.observe(inner, { childList: true, subtree: true });
    }
    let cancelled = false;
    void document.fonts?.ready.then(() => {
      if (!cancelled) {
        schedule();
      }
    });
    return () => {
      cancelled = true;
      cancelAnimationFrame(pending);
      stopResize();
      changes?.disconnect();
    };
  }, [ready, mountDemo, away]);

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
      className="pointer-events-none relative h-full w-full overflow-hidden [contain:layout_style_paint] select-none"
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
          {mountDemo ? (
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
      <PlaybackKeystrokes keystrokes={walk.keystrokes} />
    </div>
  );
}

const PLAYBACK_WIDTH = 640;
const PLAYBACK_HEIGHT = 400;

/**
 * The baked card preview: a single crisp WebP <img> poster for instant first
 * paint, scrolling, and reduced motion, paired with a hardware-decoded <video>
 * that runs completely off the main thread when granted a playback slot.
 * Cards register well ahead of the viewport, the scheduler grants ahead
 * cards a first play before visible ones loop, and a granted baked video
 * keeps playing through scroll — so playback is already under way, not
 * just starting, when the scroll reaches the card.
 */
function BakedComponentThumbnail({ slug, eager }: { slug: string; eager?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const handleRef = useRef<PlaybackHandle | null>(null);
  const hoveredRef = useRef(false);
  const playingRef = useRef(false);
  const endedRef = useRef(false);
  const hydrated = useHydrated();
  const [near, setNear] = useState(false);
  const [videoMounted, setVideoMounted] = useState(false);
  // Source of the video that last fired `playing`; keyed by src so a theme
  // switch reads as not-ready (poster shows) until the new source plays.
  const [readySrc, setReadySrc] = useState<string | null>(null);
  const [videoFailed, setVideoFailed] = useState(false);
  const reduced = useReducedMotionPreference();
  const dark = useDarkTheme();
  const previewOpen = useSyncExternalStore(
    subscribeQuickViewOpen,
    isQuickViewOpen,
    () => false,
  );

  const media = hydrated ? window.__uilabThumbnails?.[slug] : undefined;
  const themeKey = dark ? "dark" : "light";
  const themeMedia: BakedThemeMedia | undefined = media
    ? media[themeKey]
    : hydrated
      ? {
          poster: `/thumbnails/${slug}.${themeKey}.webp`,
          video: `/thumbnails/${slug}.${themeKey}.mp4`,
        }
      : undefined;

  useEffect(() => {
    const frame = ref.current;
    if (!frame) {
      return;
    }
    // Observe the card, not the frame: content-visibility hides what is
    // inside an offscreen card from observers, whatever their margin. The
    // 1200px margin (the live thumbnail's picture-ahead distance) registers
    // the card before the scroll arrives, so the scheduler can grant it a
    // first play ahead of the viewport (see playback-scheduler tiers).
    const target = frame.closest("li") ?? frame;
    const mount = () => setNear(true);
    const unmount = () => {
      setNear(false);
      setVideoMounted(false);
      setReadySrc(null);
    };
    const stopObserving = observeIntersection(target, "1200px", (intersecting) => {
      if (intersecting) {
        cancelCleanup(unmount);
        // Urgent: a <video> mount is cheap, so it must not queue behind the
        // scroll-rest timer — that queue was the multi-second start delay.
        enqueueMount(mount, true);
      } else {
        cancelMount(mount);
        // Pause and release the scheduler slot synchronously (0ms), while
        // deferring React state teardown until scrolling settles.
        playingRef.current = false;
        videoRef.current?.pause();
        handleRef.current?.unregister();
        handleRef.current = null;
        enqueueCleanup(unmount);
      }
    });
    return () => {
      stopObserving();
      cancelMount(mount);
      cancelCleanup(unmount);
    };
  }, []);

  // Entering the viewport itself pokes the scheduler, so an already-registered
  // baked card can be granted a slot mid-scroll instead of at scroll rest.
  useEffect(() => {
    const card = ref.current?.closest("li") ?? ref.current;
    if (!card) {
      return;
    }
    return observeIntersection(card, "0px", (intersecting) => {
      if (intersecting) {
        pokePlayback();
      }
    });
  }, []);

  // Hovering a card prioritizes it in the concurrency-capped playback scheduler.
  useEffect(() => {
    const card = ref.current?.closest("li");
    if (!card) {
      return;
    }
    const onEnter = (event: PointerEvent) => {
      if (!event.isTrusted) {
        return;
      }
      hoveredRef.current = true;
      handleRef.current?.setHovered(true);
    };
    const onLeave = (event: PointerEvent) => {
      if (!event.isTrusted) {
        return;
      }
      hoveredRef.current = false;
      handleRef.current?.setHovered(false);
    };
    card.addEventListener("pointerenter", onEnter);
    card.addEventListener("pointerleave", onLeave);
    return () => {
      card.removeEventListener("pointerenter", onEnter);
      card.removeEventListener("pointerleave", onLeave);
    };
  }, []);

  const active = near && !reduced && !previewOpen && !videoFailed && !!themeMedia;

  // Register with the hardware-decoder concurrency scheduler while active.
  useEffect(() => {
    const frame = ref.current;
    if (!active || !frame) {
      playingRef.current = false;
      endedRef.current = false;
      videoRef.current?.pause();
      setVideoMounted(false);
      setReadySrc(null);
      return;
    }
    const pauseVideo = () => {
      playingRef.current = false;
      videoRef.current?.pause();
    };
    const handle = registerPlayer({
      element: frame,
      // Hardware decoding runs off the main thread: keep playing through
      // scroll so a pre-roll granted ahead of the viewport is still moving
      // when the scroll reaches it.
      pauseOnScroll: false,
      play() {
        playingRef.current = true;
        const video = videoRef.current;
        if (!video) {
          setVideoMounted(true);
          return;
        }
        if (endedRef.current || video.ended) {
          endedRef.current = false;
          video.currentTime = 0;
        }
        void video.play().catch(() => undefined);
      },
      pause: pauseVideo,
    });
    handleRef.current = handle;
    if (hoveredRef.current) {
      handle.setHovered(true);
    }
    return () => {
      pauseVideo();
      handle.unregister();
      handleRef.current = null;
    };
  }, [active]);

  // Start playback once the <video> mounts or switches theme source.
  const videoSrc = themeMedia?.video;
  const videoReady = !!videoSrc && readySrc === videoSrc;
  useEffect(() => {
    if (!videoMounted || !videoSrc) {
      return;
    }
    endedRef.current = false;
    const video = videoRef.current;
    if (!video) {
      return;
    }
    if (playingRef.current) {
      void video.play().catch(() => undefined);
    }
  }, [videoMounted, videoSrc]);

  return (
    <div
      ref={ref}
      aria-hidden="true"
      inert
      data-entrance="off"
      className="pointer-events-none relative h-full w-full overflow-hidden [contain:layout_style_paint] select-none"
    >
      <div
        data-media="baked"
        data-scale={media ? String(media.scale) : undefined}
        data-cx={media ? String(media.cx) : undefined}
        data-cy={media ? String(media.cy) : undefined}
        data-w={media ? String(media.w) : undefined}
        data-h={media ? String(media.h) : undefined}
        className="relative h-full w-full"
      >
        {themeMedia && (
          <img
            src={themeMedia.poster}
            alt=""
            width={PLAYBACK_WIDTH}
            height={PLAYBACK_HEIGHT}
            loading={eager ? "eager" : "lazy"}
            decoding="async"
            draggable={false}
            data-baked-picture=""
            className="h-full w-full object-cover"
          />
        )}
        {videoMounted && themeMedia && (
          <div
            data-baked-playback=""
            className={cn(
              "absolute inset-0 overflow-hidden transition-opacity duration-150 ease-ui-out",
              videoReady ? "opacity-100" : "opacity-0",
            )}
          >
            <video
              ref={videoRef}
              src={themeMedia.video}
              poster={themeMedia.poster}
              muted
              playsInline
              preload="auto"
              disablePictureInPicture
              disableRemotePlayback
              onPlaying={() => {
                setReadySrc(themeMedia.video);
              }}
              onEnded={() => {
                endedRef.current = true;
                handleRef.current?.yieldSlot(REST_BETWEEN);
              }}
              onError={() => {
                setVideoFailed(true);
              }}
              className="h-full w-full object-cover"
            >
              <track kind="captions" />
            </video>
          </div>
        )}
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
  // live demos unless baked media is present or `?baked` is requested.
  const hasManifest = typeof window !== "undefined" && !!window.__uilabThumbnails?.[slug];
  const live =
    params.get("bake") === slug ||
    (import.meta.env.DEV && !params.has("baked") && !hasManifest);
  return live ? (
    <LiveComponentThumbnail slug={slug} variant={variant} />
  ) : (
    <BakedComponentThumbnail slug={slug} eager={eager} />
  );
}
