/**
 * Shared observers and scroll-aware playback scheduler for card thumbnails.
 *
 * Keeps the home grid inside the frame budget by:
 * - sharing one IntersectionObserver per rootMargin and one ResizeObserver,
 * - pausing live-demo playback immediately when scrolling (hardware-decoded
 *   baked videos keep playing through scroll, off the main thread),
 * - running offscreen removals immediately instead of waiting for scroll rest,
 * - staggering expensive mounts after scroll settles, and
 * - capping simultaneously playing cards with round-robin baton passing:
 *   every nearby card gets a first play (visible ones first, then cards
 *   mounted ahead of the viewport) before any card loops, so pre-roll
 *   cards are already playing when the scroll reaches them.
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
const urgentMountQueue = new Set<() => void>();
let mountTimer = 0;
let urgentTimer = 0;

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

// Urgent mounts (baked cards) are cheap — register and mount a <video> — so
// they drain one per frame even mid-scroll, instead of queueing behind the
// scroll-rest timer and starting seconds late. Live-demo mounts stay on the
// slow after-rest queue above.
function drainUrgentMounts() {
  urgentTimer = 0;
  if (documentHidden) {
    return;
  }
  const next = urgentMountQueue.values().next().value;
  if (!next) {
    return;
  }
  urgentMountQueue.delete(next);
  next();
  if (urgentMountQueue.size > 0) {
    urgentTimer = window.setTimeout(drainUrgentMounts, 16);
  }
}

function scheduleUrgentDrain() {
  if (urgentTimer || urgentMountQueue.size === 0 || documentHidden) {
    return;
  }
  urgentTimer = window.setTimeout(drainUrgentMounts, 16);
}

/**
 * Queues a card mount to run one at a time after scrolling stops, or — with
 * `urgent` — one per frame even while scrolling (baked video cards).
 */
export function enqueueMount(task: () => void, urgent = false) {
  if (urgent) {
    urgentMountQueue.add(task);
    scheduleUrgentDrain();
  } else {
    mountQueue.add(task);
    scheduleDrain();
  }
}

/** Cancels a queued mount (e.g. when a card scrolls away before mounting). */
export function cancelMount(task: () => void) {
  mountQueue.delete(task);
  urgentMountQueue.delete(task);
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
  /**
   * Keep playing through page scroll. For hardware-decoded players (baked
   * card videos) decoding costs the main thread nothing, and a card that was
   * granted a slot ahead of the viewport should still be moving when the
   * scroll reaches it. Live DOM demos opt out so scroll frames stay JS-free.
   */
  pauseOnScroll?: boolean;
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
  /** In the viewport at the last settled reconcile; a false-to-true flip is an arrival. */
  lastVisible: boolean;
};

const slots = new Set<Slot>();
let nextOrder = 1;
let reconcileScheduled = false;

function maxConcurrent() {
  if (typeof window === "undefined") {
    return 12;
  }
  // Sized so every card in view can be playing at once (a desktop viewport
  // shows ~12-16 cards; queued first plays were the visible start delay),
  // while still bounding hardware decoders and offscreen pre-rolls. Baked
  // videos decode off the main thread, so this costs scroll frames nothing.
  return window.innerWidth < 640 ? 4 : 12;
}

function reconcile() {
  reconcileScheduled = false;
  if (documentHidden) {
    for (const slot of slots) {
      if (slot.state === "playing") {
        slot.state = "waiting";
        slot.client.pause();
      }
    }
    return;
  }

  const limit = maxConcurrent();
  const centerY = typeof window !== "undefined" ? window.innerHeight / 2 : 400;
  const playing: Array<Slot> = [];
  const waiting: Array<Slot> = [];
  // One rect read per slot: visibility now, plus distance for ordering.
  const visibleNow = new Map<Slot, boolean>();
  const distances = new Map<Slot, number>();
  for (const slot of slots) {
    const rect = slot.client.element.getBoundingClientRect();
    visibleNow.set(
      slot,
      typeof window !== "undefined" && rect.bottom > 0 && rect.top < window.innerHeight,
    );
    distances.set(slot, Math.abs(rect.top + rect.height / 2 - centerY));
    if (slot.state === "playing") {
      playing.push(slot);
    } else if (slot.state === "waiting") {
      waiting.push(slot);
    }
  }
  // Waiting and resting cards that entered the viewport since the last
  // settled reconcile.
  const arrived = new Map<Slot, boolean>();
  for (const slot of slots) {
    if (slot.state !== "playing") {
      arrived.set(slot, visibleNow.get(slot) === true && !slot.lastVisible);
    }
  }
  // An arrived card that is resting between loops wakes immediately (the
  // hover path already does this) instead of sitting on its last frame
  // while the person is looking at it.
  for (const slot of slots) {
    if (slot.state === "resting" && arrived.get(slot)) {
      window.clearTimeout(slot.restTimer);
      slot.restTimer = 0;
      slot.state = "waiting";
      waiting.push(slot);
    }
  }
  const byPlayThenDistance = (a: Slot, b: Slot) => {
    if (a.playedCount !== b.playedCount) {
      return a.playedCount - b.playedCount;
    }
    const distDiff = (distances.get(a) ?? 0) - (distances.get(b) ?? 0);
    return Math.abs(distDiff) > 4 ? distDiff : a.order - b.order;
  };
  // Among cards that just arrived, the one nearest the viewport centre is
  // the one being looked at, so it jumps the queue ahead of first plays.
  const byDistance = (a: Slot, b: Slot) => {
    const distDiff = (distances.get(a) ?? 0) - (distances.get(b) ?? 0);
    return Math.abs(distDiff) > 4 ? distDiff : a.order - b.order;
  };
  const granted = new Set<Slot>();
  const settleVisibility = () => {
    for (const slot of slots) {
      // An arrived waiter that has not been granted yet keeps its claim
      // until it actually gets a slot.
      if (slot.state === "waiting" && arrived.get(slot) && !granted.has(slot)) {
        continue;
      }
      slot.lastVisible = visibleNow.get(slot) ?? slot.lastVisible;
    }
  };

  // While scrolling, main-thread players (live demos) pause immediately and
  // only hardware-decoded players grant, so a card scrolled to can start
  // mid-scroll instead of after the rest timer. Visibility claims are not
  // settled while scrolling: arrivals are judged against the last rest
  // position until scrolling settles.
  if (scrolling) {
    for (let i = playing.length - 1; i >= 0; i -= 1) {
      const slot = playing[i];
      if (slot.client.pauseOnScroll !== false) {
        slot.state = "waiting";
        slot.client.pause();
        playing.splice(i, 1);
        waiting.push(slot);
      }
    }
  }
  const pool = scrolling
    ? waiting.filter((slot) => slot.client.pauseOnScroll === false)
    : waiting;

  // If a hovered (or just-arrived, or otherwise visible) card is waiting and
  // all slots are busy, preempt one playing slot: any non-hovered slot for
  // a hovered card, or the farthest offscreen slot for a visible one, so a
  // card the person is looking at never waits on a clip playing below the
  // fold. The waiter that earned the slot is granted it first below.
  let preemptedFor: Slot | undefined;
  if (playing.length >= limit) {
    const hoveredWaiting = pool.find((slot) => slot.hovered);
    const arrivedWaiting = hoveredWaiting
      ? undefined
      : pool.filter((slot) => arrived.get(slot)).sort(byDistance)[0];
    const visibleWaiting =
      hoveredWaiting || arrivedWaiting
        ? undefined
        : pool.find((slot) => visibleNow.get(slot));
    const candidate = hoveredWaiting ?? arrivedWaiting ?? visibleWaiting;
    if (candidate) {
      let victim: Slot | undefined;
      if (hoveredWaiting) {
        victim = playing.find((slot) => !slot.hovered);
      } else {
        for (const slot of playing) {
          if (slot.hovered || visibleNow.get(slot)) {
            continue;
          }
          if (!victim || (distances.get(slot) ?? 0) > (distances.get(victim) ?? 0)) {
            victim = slot;
          }
        }
      }
      if (victim) {
        victim.state = "waiting";
        victim.client.pause();
        playing.splice(playing.indexOf(victim), 1);
        waiting.push(victim);
        preemptedFor = candidate;
      }
    }
  }

  if (playing.length >= limit || pool.length === 0) {
    if (!scrolling) {
      settleVisibility();
    }
    return;
  }

  // Priority tiers: hovered, just-arrived, first plays (visible before
  // ahead of the viewport), then replays (visible before ahead). An ahead
  // card therefore gets a first play before any visible card loops — it is
  // already under way when the scroll reaches it — while a card that has
  // just entered the viewport outranks every ahead card, played or not.
  const tier = (slot: Slot) => {
    if (slot.hovered) {
      return 0;
    }
    if (arrived.get(slot)) {
      return 1;
    }
    const played = slot.playedCount > 0;
    return visibleNow.get(slot) ? (played ? 4 : 2) : played ? 5 : 3;
  };
  pool.sort((a, b) => {
    if (tier(a) !== tier(b)) {
      return tier(a) - tier(b);
    }
    return arrived.get(a) && arrived.get(b) ? byDistance(a, b) : byPlayThenDistance(a, b);
  });

  let needed = Math.min(limit - playing.length, pool.length);
  if (preemptedFor && needed > 0) {
    preemptedFor.state = "playing";
    preemptedFor.client.play();
    granted.add(preemptedFor);
    pool.splice(pool.indexOf(preemptedFor), 1);
    needed -= 1;
  }
  for (let i = 0; i < needed; i++) {
    const chosen = pool[i];
    chosen.state = "playing";
    chosen.client.play();
    granted.add(chosen);
  }
  if (!scrolling) {
    settleVisibility();
  }
}

function scheduleReconcile() {
  if (reconcileScheduled) {
    return;
  }
  reconcileScheduled = true;
  queueMicrotask(reconcile);
}

/** Re-runs slot allocation (e.g. a baked card just entered the viewport mid-scroll). */
export function pokePlayback() {
  scheduleReconcile();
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
    lastVisible: false,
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

function onScroll() {
  if (!scrolling) {
    scrolling = true;
    if (mountTimer) {
      window.clearTimeout(mountTimer);
      mountTimer = 0;
    }
    // Pause main-thread players immediately so scrolling runs on a quiet
    // main thread. Baked videos keep playing off-thread (see reconcile).
    reconcile();
  }
  window.clearTimeout(restTimer);
  restTimer = window.setTimeout(() => {
    restTimer = 0;
    scrolling = false;
    reconcile();
    scheduleDrain();
  }, SCROLL_REST_MS);
}

function onVisibility() {
  documentHidden = document.visibilityState === "hidden";
  if (documentHidden && mountTimer) {
    window.clearTimeout(mountTimer);
    mountTimer = 0;
  }
  if (documentHidden && urgentTimer) {
    window.clearTimeout(urgentTimer);
    urgentTimer = 0;
  }
  reconcile();
  if (!documentHidden) {
    scheduleDrain();
    scheduleUrgentDrain();
  }
}

let listenersAttached = false;

function ensureGlobalListeners() {
  if (listenersAttached || typeof window === "undefined") {
    return;
  }
  listenersAttached = true;

  // Bubble-phase scroll on window fires only for page scroll, not inner demo containers.
  window.addEventListener("scroll", onScroll, { passive: true });
  document.addEventListener("visibilitychange", onVisibility);
}

ensureGlobalListeners();
