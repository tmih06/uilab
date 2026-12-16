/**
 * Shared observers and scroll-aware playback scheduler for card thumbnails.
 *
 * Keeps the home grid inside the frame budget by:
 * - sharing one IntersectionObserver per rootMargin and one ResizeObserver,
 * - pausing all active card playback immediately when scrolling or hidden,
 * - running offscreen removals immediately instead of waiting for scroll rest,
 * - staggering expensive mounts after scroll settles, and
 * - capping simultaneously playing cards with round-robin baton passing.
 */

type IntersectionCallback = (intersecting: boolean) => void;
type ResizeCallback = (entry: ResizeObserverEntry) => void;

type IntersectionPool = {
  observer: IntersectionObserver;
  callbacks: Map<Element, IntersectionCallback>;
};

const intersectionPools = new Map<string, IntersectionPool>();

/** Observes an element on a shared IntersectionObserver for `rootMargin`. */
export function observeIntersection(
  element: Element,
  rootMargin: string,
  callback: IntersectionCallback,
) {
  let pool = intersectionPools.get(rootMargin);
  if (!pool) {
    const callbacks = new Map<Element, IntersectionCallback>();
    const observer = new IntersectionObserver(
      (entries) => {
        // When several entries arrive for the same target, the last is current.
        const latest = new Map<Element, boolean>();
        for (const entry of entries) {
          latest.set(entry.target, entry.isIntersecting);
        }
        for (const [target, intersecting] of latest) {
          callbacks.get(target)?.(intersecting);
        }
      },
      { rootMargin },
    );
    pool = { observer, callbacks };
    intersectionPools.set(rootMargin, pool);
  }
  pool.callbacks.set(element, callback);
  pool.observer.observe(element);
  return () => {
    const active = intersectionPools.get(rootMargin);
    if (!active) {
      return;
    }
    active.callbacks.delete(element);
    active.observer.unobserve(element);
    if (active.callbacks.size === 0) {
      active.observer.disconnect();
      intersectionPools.delete(rootMargin);
    }
  };
}

let resizeObserver: ResizeObserver | undefined;
const resizeCallbacks = new Map<Element, ResizeCallback>();

/** Observes an element on a single shared ResizeObserver. */
export function observeResize(element: Element, callback: ResizeCallback) {
  if (!resizeObserver) {
    resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        resizeCallbacks.get(entry.target)?.(entry);
      }
    });
  }
  resizeCallbacks.set(element, callback);
  resizeObserver.observe(element);
  return () => {
    resizeCallbacks.delete(element);
    resizeObserver?.unobserve(element);
    if (resizeCallbacks.size === 0) {
      resizeObserver?.disconnect();
      resizeObserver = undefined;
    }
  };
}

/** How long the page must hold still before mounts and playback resume. */
const SCROLL_REST_MS = 180;
/** Spacing between expensive card mounts once at rest. */
const MOUNT_STEP_MS = 40;

let scrolling = false;
let restTimer = 0;
let documentHidden =
  typeof document !== "undefined" ? document.visibilityState === "hidden" : false;

const cleanupQueue = new Set<() => void>();
const mountQueue = new Set<() => void>();
let mountTimer = 0;

function drainMounts() {
  mountTimer = 0;
  if (scrolling || documentHidden) {
    return;
  }
  // Run deferred offscreen cleanups first once scrolling has stopped, so
  // offscreen decoders are freed without ever causing React work mid-scroll.
  if (cleanupQueue.size > 0) {
    const tasks = [...cleanupQueue];
    cleanupQueue.clear();
    for (const task of tasks) {
      task();
    }
  }
  const next = mountQueue.values().next().value;
  if (!next) {
    return;
  }
  mountQueue.delete(next);
  next();
  if (mountQueue.size > 0) {
    mountTimer = window.setTimeout(drainMounts, MOUNT_STEP_MS);
  }
}

function scheduleDrain() {
  if (
    mountTimer ||
    (mountQueue.size === 0 && cleanupQueue.size === 0) ||
    scrolling ||
    documentHidden
  ) {
    return;
  }
  mountTimer = window.setTimeout(drainMounts, MOUNT_STEP_MS);
}

/** Queues an expensive card mount to run one at a time after scrolling stops. */
export function enqueueMount(task: () => void) {
  mountQueue.add(task);
  scheduleDrain();
}

/** Cancels a queued mount (e.g. when a card scrolls away before mounting). */
export function cancelMount(task: () => void) {
  mountQueue.delete(task);
}

/** Defers offscreen React cleanup until scrolling stops so scroll frames stay zero-JS. */
export function enqueueCleanup(task: () => void) {
  cleanupQueue.add(task);
  scheduleDrain();
}

/** Cancels a deferred cleanup if the card scrolled back into view. */
export function cancelCleanup(task: () => void) {
  cleanupQueue.delete(task);
}

export type PlaybackClient = {
  element: HTMLElement;
  /** Starts or resumes playback without tearing down the DOM. */
  play: () => void;
  /** Pauses playback in place while keeping the rendered frame visible. */
  pause: () => void;
};

export type PlaybackHandle = {
  /** Yields the active slot when a clip finishes and rests before looping. */
  yieldSlot: (restMs: number) => void;
  /** Prioritizes a card while the pointer is on it. */
  setHovered: (hovered: boolean) => void;
  /** Removes this player from the scheduler. */
  unregister: () => void;
};

type Slot = {
  client: PlaybackClient;
  state: "waiting" | "playing" | "resting";
  hovered: boolean;
  playedCount: number;
  restTimer: number;
  order: number;
};

const slots = new Set<Slot>();
let nextOrder = 1;
let reconcileScheduled = false;

function maxConcurrent() {
  if (typeof window === "undefined") {
    return 4;
  }
  return window.innerWidth < 640 ? 2 : 4;
}

function distanceToCenter(element: HTMLElement, centerY: number) {
  const rect = element.getBoundingClientRect();
  return Math.abs(rect.top + rect.height / 2 - centerY);
}

function reconcile() {
  reconcileScheduled = false;
  if (scrolling || documentHidden) {
    for (const slot of slots) {
      if (slot.state === "playing") {
        slot.state = "waiting";
        slot.client.pause();
      }
    }
    return;
  }

  const limit = maxConcurrent();
  const playing: Array<Slot> = [];
  const waiting: Array<Slot> = [];
  for (const slot of slots) {
    if (slot.state === "playing") {
      playing.push(slot);
    } else if (slot.state === "waiting") {
      waiting.push(slot);
    }
  }

  // If a hovered card is waiting and all slots are busy, preempt one non-hovered slot.
  if (playing.length >= limit) {
    const hoveredWaiting = waiting.find((slot) => slot.hovered);
    if (hoveredWaiting) {
      const victim = playing.find((slot) => !slot.hovered);
      if (victim) {
        victim.state = "waiting";
        victim.client.pause();
        playing.splice(playing.indexOf(victim), 1);
        waiting.push(victim);
      }
    }
  }

  if (playing.length >= limit || waiting.length === 0) {
    return;
  }

  const centerY = typeof window !== "undefined" ? window.innerHeight / 2 : 400;
  const distances = new Map<Slot, number>();
  for (const slot of waiting) {
    distances.set(slot, distanceToCenter(slot.client.element, centerY));
  }

  waiting.sort((a, b) => {
    if (a.hovered !== b.hovered) {
      return a.hovered ? -1 : 1;
    }
    if (a.playedCount !== b.playedCount) {
      return a.playedCount - b.playedCount;
    }
    const distDiff = (distances.get(a) ?? 0) - (distances.get(b) ?? 0);
    if (Math.abs(distDiff) > 4) {
      return distDiff;
    }
    return a.order - b.order;
  });

  const needed = Math.min(limit - playing.length, waiting.length);
  for (let i = 0; i < needed; i++) {
    const chosen = waiting[i];
    chosen.state = "playing";
    chosen.client.play();
  }
}

function scheduleReconcile() {
  if (reconcileScheduled) {
    return;
  }
  reconcileScheduled = true;
  queueMicrotask(reconcile);
}

/** Registers a mounted card player with the concurrency-capped scheduler. */
export function registerPlayer(client: PlaybackClient): PlaybackHandle {
  const slot: Slot = {
    client,
    state: "waiting",
    hovered: false,
    playedCount: 0,
    restTimer: 0,
    order: nextOrder++,
  };
  slots.add(slot);
  scheduleReconcile();

  return {
    yieldSlot(restMs: number) {
      if (!slots.has(slot)) {
        return;
      }
      window.clearTimeout(slot.restTimer);
      slot.state = "resting";
      slot.playedCount += 1;
      slot.restTimer = window.setTimeout(() => {
        slot.restTimer = 0;
        if (!slots.has(slot)) {
          return;
        }
        slot.state = "waiting";
        reconcile();
      }, restMs);
      reconcile();
    },

    setHovered(hovered: boolean) {
      if (!slots.has(slot) || slot.hovered === hovered) {
        return;
      }
      slot.hovered = hovered;
      if (hovered && slot.state === "resting") {
        window.clearTimeout(slot.restTimer);
        slot.restTimer = 0;
        slot.state = "waiting";
      }
      if (hovered) {
        reconcile();
      }
    },

    unregister() {
      window.clearTimeout(slot.restTimer);
      slot.restTimer = 0;
      const wasPlaying = slot.state === "playing";
      slots.delete(slot);
      if (wasPlaying) {
        scheduleReconcile();
      }
    },
  };
}

let listenersAttached = false;

function ensureGlobalListeners() {
  if (listenersAttached || typeof window === "undefined") {
    return;
  }
  listenersAttached = true;

  const onScroll = () => {
    if (!scrolling) {
      scrolling = true;
      if (mountTimer) {
        window.clearTimeout(mountTimer);
        mountTimer = 0;
      }
      // Pause active replayers immediately so scrolling runs on a quiet main thread.
      reconcile();
    }
    window.clearTimeout(restTimer);
    restTimer = window.setTimeout(() => {
      restTimer = 0;
      scrolling = false;
      reconcile();
      scheduleDrain();
    }, SCROLL_REST_MS);
  };

  const onVisibility = () => {
    documentHidden = document.visibilityState === "hidden";
    if (documentHidden && mountTimer) {
      window.clearTimeout(mountTimer);
      mountTimer = 0;
    }
    reconcile();
    if (!documentHidden) {
      scheduleDrain();
    }
  };

  // Bubble-phase scroll on window fires only for page scroll, not inner demo containers.
  window.addEventListener("scroll", onScroll, { passive: true });
  document.addEventListener("visibilitychange", onVisibility);
}

ensureGlobalListeners();
