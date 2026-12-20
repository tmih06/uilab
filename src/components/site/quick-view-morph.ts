/**
 * The card-to-preview morph. GPU compositor transforms and opacity only (zero
 * layout thrash): flat surface/media layers reshape from the card's exact
 * bounds to the preview's, the thumbnail clone glides on a single flat
 * transform, the info block slides over cleanly, and the controls fade in. The
 * live demo mounts once the panel lands, takes over behind the snapshot, and
 * flies straight back on close without re-cloning the thumbnail DOM.
 *
 * Parts are matched by `data-flight` on the card and on the panel.
 */

import { contentSize, fitStageScale, THUMBNAIL_STAGE } from "./thumbnail-fit";

// Smooth zero-velocity launch with a calm settle — no flick, snap or jitter.
const EASE = "cubic-bezier(0.38, 0, 0.18, 1)";
// Immediate response when turning around mid-opening while already in motion.
const TURNAROUND_EASE = "cubic-bezier(0.22, 1, 0.36, 1)";
const OPEN_MS = 400;
/** Slightly faster exit than entrance, with room for theme blends. */
export const CLOSE_MS = 380;
const HAND_OVER_MS = 150;

const MATRIX_2D =
  /^matrix\(\s*([^,]+),\s*([^,]+),\s*([^,]+),\s*([^,]+),\s*([^,]+),\s*([^)]+)\)$/;
const FULL_CLIP = "inset(0px 0px 0px 0px)";
const FULL_INFO_CLIP = "inset(0px 0px 0px 0px round 16px)";

type Track = {
  element: HTMLElement;
  from: Keyframe;
  to: Keyframe;
  /** Part of the opening this track runs in; the whole of it when it travels. */
  span?: [start: number, end: number];
};

type ThumbnailMetrics = {
  scale: number;
  cx: number;
  cy: number;
  w: number;
  h: number;
  baked?: boolean;
};

const part = (root: HTMLElement, name: string) =>
  root.querySelector<HTMLElement>(`[data-flight="${name}"]`);

const shift = (x: number, y: number) => `translate(${x}px, ${y}px)`;

const isHtmlElement = (node: Node): node is HTMLElement =>
  "style" in node && "dataset" in node;

function createBgLayer(radius: string, background: string) {
  const el = document.createElement("div");
  el.setAttribute("aria-hidden", "true");
  Object.assign(el.style, {
    position: "absolute",
    inset: "0",
    borderRadius: radius,
    background,
    pointerEvents: "none",
    zIndex: "0",
    transformOrigin: "0 0",
    willChange: "transform",
  });
  return el;
}

/**
 * Converts a live computed 2D transform matrix back into `translate()` / `scale()`
 * so interrupting an opening animation interpolates the exact same transform list
 * without jumping or decomposing through an unexpected path.
 */
function readTransformState(element: HTMLElement, withScale: boolean) {
  const value = getComputedStyle(element).transform;
  if (!value || value === "none") {
    return {
      transform: withScale ? "translate(0px, 0px) scale(1, 1)" : "translate(0px, 0px)",
      tx: 0,
      ty: 0,
    };
  }
  const match = MATRIX_2D.exec(value);
  if (match) {
    const a = Number(match[1]);
    const b = Number(match[2]);
    const c = Number(match[3]);
    const d = Number(match[4]);
    const tx = Number(match[5]);
    const ty = Number(match[6]);
    if (b === 0 && c === 0) {
      return {
        transform: withScale
          ? `translate(${tx}px, ${ty}px) scale(${a}, ${d})`
          : `translate(${tx}px, ${ty}px)`,
        tx,
        ty,
      };
    }
  }
  return { transform: value, tx: 0, ty: 0 };
}

const readTransform = (element: HTMLElement, withScale: boolean) =>
  readTransformState(element, withScale).transform;

function readClip(element: HTMLElement, fallback: string) {
  const value = getComputedStyle(element).clipPath;
  return value && value !== "none" ? value : fallback;
}

function infoClipInset(infoFrom: DOMRect, infoTo: DOMRect) {
  const excessW = Math.max(0, infoTo.width - infoFrom.width);
  const excessH = Math.max(0, infoTo.height - infoFrom.height);
  return excessW > 0.5 || excessH > 0.5
    ? `inset(0px ${excessW}px ${excessH}px 0px round 16px)`
    : undefined;
}

function descClipInset(descFrom: DOMRect, descTo: DOMRect) {
  const excess = Math.max(0, descTo.height - descFrom.height);
  return excess > 0.5 ? `inset(0px 0px ${excess}px 0px)` : undefined;
}

function infoChildShift(
  from: DOMRect,
  to: DOMRect,
  infoFrom: DOMRect,
  infoTo: DOMRect,
  tx = 0,
  ty = 0,
) {
  // Subtract only the child's own transform `(tx, ty)`: `infoTarget`'s active
  // translation cancels out because both `to` and `infoTo` share it.
  return {
    dx: from.left - infoFrom.left - (to.left - tx - infoTo.left),
    dy: from.top - infoFrom.top - (to.top - ty - infoTo.top),
  };
}

/** Reads cached thumbnail fit metrics in O(1), falling back to measurement if absent. */
function readThumbnailMetrics(
  thumbnail: HTMLElement,
  demoSize?: { width: number; height: number },
  cached?: ThumbnailMetrics,
): ThumbnailMetrics {
  const scale = Number(thumbnail.dataset.scale);
  const cx = Number(thumbnail.dataset.cx);
  const cy = Number(thumbnail.dataset.cy);
  const w = Number(thumbnail.dataset.w);
  const h = Number(thumbnail.dataset.h);
  const baked = thumbnail.dataset.media === "baked";
  if (scale > 0 && Number.isFinite(cx) && Number.isFinite(cy) && w > 0 && h > 0) {
    return { scale, cx, cy, w, h, baked };
  }
  if (cached) {
    return cached;
  }
  if (baked) {
    return {
      scale: 0.6,
      cx: 400,
      cy: 200,
      w: demoSize && demoSize.width > 0 ? demoSize.width : 640,
      h: demoSize && demoSize.height > 0 ? demoSize.height : 400,
      baked: true,
    };
  }
  const size = contentSize(thumbnail);
  const fallbackScale =
    (thumbnail.offsetWidth > 0
      ? thumbnail.getBoundingClientRect().width / thumbnail.offsetWidth
      : thumbnail.getBoundingClientRect().width / THUMBNAIL_STAGE) || 1;
  return {
    scale: fallbackScale,
    cx: size.x + size.width / 2,
    cy: size.y + size.height / 2,
    w: demoSize && demoSize.width > 0 ? demoSize.width : size.width,
    h: demoSize && demoSize.height > 0 ? demoSize.height : size.height,
  };
}

/** Batches every layout read for `card` and `panel` before any style mutation. */
function measureGeometry(
  card: HTMLElement,
  panel: HTMLElement,
  clipHost: HTMLElement,
  demoSize?: { width: number; height: number },
  cachedMetrics?: ThumbnailMetrics,
) {
  const cardRect = card.getBoundingClientRect();
  const panelRect = panel.getBoundingClientRect();
  const hostTop =
    clipHost === panel ? panelRect.top : clipHost.getBoundingClientRect().top;
  const headerLine = Math.max(
    0,
    document.querySelector("header")?.getBoundingClientRect().bottom ?? 0,
  );

  const infoSource = part(card, "info");
  const infoTarget = part(panel, "info");
  const infoFrom = infoSource?.getBoundingClientRect();
  const infoTo = infoTarget?.getBoundingClientRect();

  const descSource = part(card, "description");
  const descTarget = part(panel, "description");
  const descFrom = descSource?.getBoundingClientRect();
  const descTo = descTarget?.getBoundingClientRect();

  const tagsSource = part(card, "tags");
  const tagsTarget = part(panel, "tags");
  const tagsFrom = tagsSource?.getBoundingClientRect();
  const tagsTo = tagsTarget?.getBoundingClientRect();

  const footerSource = part(card, "footer");
  const footerTarget = part(panel, "footer");
  const footerFrom = footerSource?.getBoundingClientRect();
  const footerTo = footerTarget?.getBoundingClientRect();

  const mediaSource = part(card, "media");
  const mediaTarget = part(panel, "media");
  const mediaFrom = mediaSource?.getBoundingClientRect();
  const mediaTo = mediaTarget?.getBoundingClientRect();

  const thumbnail = mediaSource?.querySelector<HTMLElement>(":scope > div > div") ?? null;
  const layer = part(panel, "media-copy");
  const frame = part(panel, "frame");
  const roomRect = frame?.getBoundingClientRect();
  const metrics =
    thumbnail && layer && frame && roomRect && mediaFrom && mediaTo
      ? readThumbnailMetrics(thumbnail, demoSize, cachedMetrics)
      : cachedMetrics;

  const chrome = [...panel.querySelectorAll<HTMLElement>('[data-flight="chrome"]')];
  const chromeLate = [
    ...panel.querySelectorAll<HTMLElement>('[data-flight="chrome-late"]'),
  ];

  return {
    cardRect,
    panelRect,
    hostTop,
    headerLine,
    infoTarget,
    infoFrom,
    infoTo,
    descTarget,
    descFrom,
    descTo,
    tagsTarget,
    tagsFrom,
    tagsTo,
    footerTarget,
    footerFrom,
    footerTo,
    mediaTarget,
    mediaFrom,
    mediaTo,
    thumbnail,
    layer,
    frame,
    roomRect,
    metrics,
    chrome,
    chromeLate,
  };
}

type Geometry = ReturnType<typeof measureGeometry>;

const boxTransform = (from: DOMRect, to: DOMRect) =>
  `${shift(from.left - to.left, from.top - to.top)} scale(${from.width / Math.max(to.width, 1)}, ${from.height / Math.max(to.height, 1)})`;

function mediaTransforms(
  metrics: ThumbnailMetrics,
  roomRect: DOMRect,
  mediaFrom: DOMRect,
  mediaTo: DOMRect,
) {
  const stageScale =
    fitStageScale(
      metrics.w,
      metrics.h,
      Math.max(1, roomRect.width - 32),
      Math.max(1, roomRect.height),
    ) || 1;
  const startX = mediaFrom.left + mediaFrom.width / 2 - mediaTo.left;
  const startY = mediaFrom.top + mediaFrom.height / 2 - mediaTo.top;
  const endX = roomRect.left + roomRect.width / 2 - mediaTo.left;
  const endY = roomRect.top + roomRect.height / 2 - mediaTo.top;
  if (metrics.baked) {
    const halfW = mediaFrom.width / 2;
    const halfH = mediaFrom.height / 2;
    const cardComponentScale = metrics.scale * (mediaFrom.width / 640);
    const arriveScale = cardComponentScale > 0 ? stageScale / cardComponentScale : 1;
    const fromTransform = `${shift(startX - halfW, startY - halfH)} scale(1, 1)`;
    const arrived = `${shift(endX - halfW * arriveScale, endY - halfH * arriveScale)} scale(${arriveScale}, ${arriveScale})`;
    const closeRatio = stageScale > 0 ? cardComponentScale / stageScale : 1;
    const home = `${shift(startX - endX, startY - endY)} scale(${closeRatio}, ${closeRatio})`;
    return { fromTransform, arrived, home };
  }
  const fromTransform = `${shift(startX - metrics.cx * metrics.scale, startY - metrics.cy * metrics.scale)} scale(${metrics.scale}, ${metrics.scale})`;
  const arrived = `${shift(endX - metrics.cx * stageScale, endY - metrics.cy * stageScale)} scale(${stageScale}, ${stageScale})`;
  // Where the live component ends up so as to lie exactly over the card thumbnail.
  const ratio = metrics.scale / stageScale;
  const home = `${shift(startX - endX, startY - endY)} scale(${ratio}, ${ratio})`;
  return { fromTransform, arrived, home };
}

function cloneThumbnail(thumbnail: HTMLElement, layer: HTMLElement, mediaFrom?: DOMRect) {
  const cloned = thumbnail.cloneNode(true);
  if (!isHtmlElement(cloned)) {
    return undefined;
  }
  // Drop any live <video> from the flying morph layer so the already-decoded
  // poster <img> paints on frame 0 without flickering.
  cloned.querySelector("[data-baked-playback]")?.remove();
  cloned.dataset.entrance = "off";
  cloned.classList.add("[&_*]:animate-none!", "[&_*]:transition-none!");
  // A live thumbnail is the 800px stage its metrics (cx/cy/scale) are measured
  // in, so keep its width. A baked thumbnail is a full-bleed frame instead.
  const baked = thumbnail.dataset.media === "baked" && mediaFrom;
  if (baked) {
    cloned.style.width = `${mediaFrom.width}px`;
    cloned.style.height = `${mediaFrom.height}px`;
  }
  Object.assign(cloned.style, {
    top: "0px",
    left: "0px",
    transform: "",
    transformOrigin: "0 0",
    willChange: "transform, opacity",
  });
  layer.replaceChildren(cloned);
  return cloned;
}

/**
 * Clones the fitted live stage at its resting box inside `layer`, keeping the
 * inline FitStage transform so it paints exactly where the live demo sits.
 * Open popups inside the clone are dropped: they belong to the top layer and
 * must not ride home.
 */
function cloneLiveFrame(
  frame: HTMLElement,
  layer: HTMLElement,
  roomRect: DOMRect,
  mediaTo: DOMRect,
) {
  const cloned = frame.cloneNode(true);
  if (!isHtmlElement(cloned)) {
    return undefined;
  }
  cloned.querySelectorAll("[popover]").forEach((el) => el.remove());
  cloned.removeAttribute("data-flight");
  cloned.setAttribute("aria-hidden", "true");
  cloned.classList.add("[&_*]:animate-none!", "[&_*]:transition-none!");
  Object.assign(cloned.style, {
    position: "absolute",
    left: `${roomRect.left - mediaTo.left}px`,
    top: `${roomRect.top - mediaTo.top}px`,
    right: "auto",
    bottom: "auto",
    width: `${roomRect.width}px`,
    height: `${roomRect.height}px`,
    margin: "0px",
    transform: "",
    transformOrigin: "center",
    willChange: "transform, opacity",
  });
  layer.replaceChildren(cloned);
  return cloned;
}

/**
 * Clips the fixed top-layer dialog host at the bottom edge of the site header
 * while leaving left, right and bottom unconstrained (`-100vw` / `-100vh`) so
 * the morphing card slides cleanly under the top bar instead of painting over
 * it, with zero layout reads during scroll.
 */
function applyHeaderClip(
  clipHost: HTMLElement,
  hostTop: number,
  headerLine: number,
  visualTop: number,
) {
  if (headerLine <= 0) {
    return () => {};
  }
  const targetClip = `inset(${headerLine - hostTop}px -100vw -100vh -100vw)`;
  clipHost.style.clipPath = targetClip;
  let animation: Animation | undefined;
  if (visualTop < headerLine - 0.5) {
    // Tall panel already overlapping the header at rest: lower the clip line
    // smoothly so its top edge is not chopped on frame 0.
    const startClip = `inset(${visualTop - hostTop}px -100vw -100vh -100vw)`;
    animation = clipHost.animate([{ clipPath: startClip }, { clipPath: targetClip }], {
      duration: 100,
      easing: TURNAROUND_EASE,
      fill: "forwards",
    });
  }
  return () => {
    animation?.cancel();
    clipHost.style.clipPath = "";
  };
}

/** Sets up the shared flight layers and tracks from a pre-measured `Geometry`. */
function setupLayers(geom: Geometry, panel: HTMLElement) {
  const tracks: Array<Track> = [];
  const cleanups: Array<() => void> = [];

  const shellBg = createBgLayer("1.375rem", "var(--surface)");
  panel.prepend(shellBg);
  panel.style.backgroundColor = "transparent";
  panel.style.overflow = "visible";
  cleanups.push(() => {
    shellBg.remove();
    panel.style.backgroundColor = "";
    panel.style.overflow = "";
  });
  tracks.push({
    element: shellBg,
    from: { transform: boxTransform(geom.cardRect, geom.panelRect) },
    to: { transform: "translate(0px, 0px) scale(1, 1)" },
  });

  if (geom.infoTarget && geom.infoFrom && geom.infoTo) {
    const infoTarget = geom.infoTarget;
    infoTarget.style.backgroundColor = "var(--surface)";
    infoTarget.style.borderRadius = "16px";
    infoTarget.style.willChange = "transform, clip-path";
    cleanups.push(() => {
      infoTarget.style.backgroundColor = "";
      infoTarget.style.borderRadius = "";
      infoTarget.style.willChange = "";
    });
    const dx = geom.infoFrom.left - geom.infoTo.left;
    const dy = geom.infoFrom.top - geom.infoTo.top;
    const moved = Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5;
    const clippedInfo = infoClipInset(geom.infoFrom, geom.infoTo);
    if (moved || clippedInfo) {
      const from: Keyframe = {};
      if (moved) {
        from.transform = shift(dx, dy);
      }
      if (clippedInfo) {
        from.clipPath = clippedInfo;
      }
      const to: Keyframe = {};
      if (moved) {
        to.transform = shift(0, 0);
      }
      if (clippedInfo) {
        to.clipPath = FULL_INFO_CLIP;
      }
      tracks.push({ element: infoTarget, from, to });
    }
    if (geom.descTarget && geom.descFrom && geom.descTo) {
      const descTarget = geom.descTarget;
      const clippedDesc = descClipInset(geom.descFrom, geom.descTo);
      if (clippedDesc) {
        descTarget.style.willChange = "clip-path";
        cleanups.push(() => {
          descTarget.style.willChange = "";
        });
        tracks.push({
          element: descTarget,
          from: { clipPath: clippedDesc },
          to: { clipPath: FULL_CLIP },
        });
      }
    }
    for (const [target, from, to] of [
      [geom.tagsTarget, geom.tagsFrom, geom.tagsTo],
      [geom.footerTarget, geom.footerFrom, geom.footerTo],
    ] as const) {
      if (!target || !from || !to || (from.height <= 0 && to.height <= 0)) {
        continue;
      }
      const { dx: childDx, dy: childDy } = infoChildShift(
        from,
        to,
        geom.infoFrom,
        geom.infoTo,
      );
      if (Math.abs(childDx) > 0.5 || Math.abs(childDy) > 0.5) {
        target.style.willChange = "transform";
        cleanups.push(() => {
          target.style.willChange = "";
        });
        tracks.push({
          element: target,
          from: { transform: shift(childDx, childDy) },
          to: { transform: shift(0, 0) },
        });
      }
    }
  }

  let mediaBg: HTMLElement | undefined;
  if (geom.mediaTarget && geom.mediaFrom && geom.mediaTo) {
    const mediaTarget = geom.mediaTarget;
    mediaBg = createBgLayer("1rem", "var(--surface-inset)");
    const createdMediaBg = mediaBg;
    mediaTarget.prepend(createdMediaBg);
    mediaTarget.style.backgroundColor = "transparent";
    mediaTarget.style.overflow = "visible";
    cleanups.push(() => {
      createdMediaBg.remove();
      mediaTarget.style.backgroundColor = "";
      mediaTarget.style.overflow = "";
    });
    tracks.push({
      element: createdMediaBg,
      from: { transform: boxTransform(geom.mediaFrom, geom.mediaTo) },
      to: { transform: "translate(0px, 0px) scale(1, 1)" },
    });
  }

  for (const element of geom.chrome) {
    tracks.push({
      element,
      from: { opacity: 0 },
      to: { opacity: 1 },
      span: [0.4, 1],
    });
  }
  for (const element of geom.chromeLate) {
    tracks.push({
      element,
      from: { opacity: 0 },
      to: { opacity: 1 },
      span: [0.68, 1],
    });
  }

  return {
    tracks,
    shellBg,
    mediaBg,
    cleanup() {
      for (const fn of cleanups) {
        fn();
      }
    },
  };
}

function play(tracks: Array<Track>, duration: number, backwards: boolean) {
  return tracks.map(({ element, from, to, span = [0, 1] }) => {
    const [start, end] = backwards ? [1 - span[1], 1 - span[0]] : span;
    return element.animate(backwards ? [to, from] : [from, to], {
      delay: start * duration,
      duration: (end - start) * duration,
      easing: end - start === 1 ? EASE : "linear",
      fill: "both",
    });
  });
}

const settled = (animations: Array<Animation>) =>
  Promise.all(animations.map((animation) => animation.finished)).then(
    () => true,
    () => false,
  );

/**
 * Keeps a closing panel riding along with page scroll so it lands on its card.
 * Header clipping lives on the fixed dialog host, so scroll updates never read
 * layout.
 */
function followPageScroll(panel: HTMLElement, startX: number, startY: number) {
  const update = () => {
    const dx = startX - window.scrollX;
    const dy = startY - window.scrollY;
    panel.style.transform = dx || dy ? `translate3d(${dx}px, ${dy}px, 0)` : "";
  };
  update();
  window.addEventListener("scroll", update, { passive: true });
  return () => window.removeEventListener("scroll", update);
}

/** Opens from `card` into `panel` right away. */
export function createMorph(
  card: HTMLElement,
  panel: HTMLElement,
  demoSize?: { width: number; height: number },
) {
  const demo = part(panel, "demo");
  const clipHost = panel.parentElement ?? panel;
  const openGeom = measureGeometry(card, panel, clipHost, demoSize);
  const cachedMetrics = openGeom.metrics;
  const layers = setupLayers(openGeom, panel);

  let copy: { clone: HTMLElement; arrived: string } | undefined;
  if (
    openGeom.thumbnail &&
    openGeom.layer &&
    openGeom.roomRect &&
    openGeom.mediaFrom &&
    openGeom.mediaTo &&
    openGeom.metrics
  ) {
    const { fromTransform, arrived } = mediaTransforms(
      openGeom.metrics,
      openGeom.roomRect,
      openGeom.mediaFrom,
      openGeom.mediaTo,
    );
    const cloned = cloneThumbnail(openGeom.thumbnail, openGeom.layer, openGeom.mediaFrom);
    if (cloned) {
      layers.tracks.push({
        element: cloned,
        from: { transform: fromTransform },
        to: { transform: arrived },
      });
      copy = { clone: cloned, arrived };
    }
  }

  // If the panel rests below the header, clip during opening too so a card
  // partially tucked under the top bar emerges cleanly from behind it.
  const openingClipped =
    openGeom.headerLine > 0 && openGeom.panelRect.top >= openGeom.headerLine - 0.5;
  const clearOpeningClip = openingClipped
    ? applyHeaderClip(
        clipHost,
        openGeom.hostTop,
        openGeom.headerLine,
        openGeom.panelRect.top,
      )
    : undefined;

  let animations = play(layers.tracks, OPEN_MS, false);
  let handOverFade: { animation: Animation; clone: HTMLElement } | undefined;
  let closing = false;
  if (demo && copy) {
    demo.style.opacity = "0";
  }

  const arrived = settled(animations).then((done) => {
    if (!done || closing) {
      return false;
    }
    // At rest the panel needs none of the flight layers; the clone holds its
    // place until the live demo finishes mounting underneath it.
    if (copy) {
      copy.clone.style.transform = copy.arrived;
      copy.clone.style.willChange = "opacity";
    }
    for (const animation of animations) {
      animation.cancel();
    }
    clearOpeningClip?.();
    layers.cleanup();
    animations = [];
    return true;
  });

  return {
    /** Resolves true once the panel has opened, false if it was closed first. */
    arrived,

    /** Dissolves the snapshot off the live demo, which is already fitted underneath. */
    handOver() {
      if (closing || !demo || !copy) {
        return;
      }
      const { clone } = copy;
      copy = undefined;
      demo.style.opacity = "";
      const fade = clone.animate([{ opacity: 1 }, { opacity: 0 }], {
        duration: HAND_OVER_MS,
        easing: "ease-out",
        fill: "forwards",
      });
      handOverFade = { animation: fade, clone };
      void settled([fade]).then(() => {
        if (handOverFade?.animation === fade) {
          handOverFade = undefined;
        }
        clone.remove();
      });
    },

    /**
     * Resolves once the panel looks exactly like the card again. `live` flies
     * the component itself back without re-cloning the thumbnail DOM.
     */
    async close(live: boolean) {
      closing = true;
      if (animations.length > 0) {
        // Still opening: turn around smoothly from the exact current on-screen
        // state to the card's current position, avoiding `animation.reverse()`
        // (which jumps to 100% open at t=0 and reverses through an ease-in curve).
        const timing = animations[0]?.effect?.getComputedTiming();
        const progress = typeof timing?.progress === "number" ? timing.progress : 0;
        if (!Number.isFinite(progress) || progress <= 0.015) {
          panel.style.visibility = "hidden";
          for (const animation of animations) {
            animation.cancel();
          }
          animations = [];
          return;
        }

        // --- Batched reads before cancelling or writing ---
        const startX = window.scrollX;
        const startY = window.scrollY;
        const geom = measureGeometry(card, panel, clipHost, demoSize, cachedMetrics);
        const shellCurrent = readTransform(layers.shellBg, true);
        const shellVisualTop = layers.shellBg.getBoundingClientRect().top;
        const mediaCurrent = layers.mediaBg
          ? readTransform(layers.mediaBg, true)
          : undefined;
        const infoState = openGeom.infoTarget
          ? readTransformState(openGeom.infoTarget, false)
          : undefined;
        const infoClipCurrent = openGeom.infoTarget
          ? readClip(openGeom.infoTarget, FULL_INFO_CLIP)
          : undefined;
        const descClipCurrent = openGeom.descTarget
          ? readClip(openGeom.descTarget, FULL_CLIP)
          : undefined;
        const infoChildren = [
          [openGeom.tagsTarget, geom.tagsFrom, geom.tagsTo],
          [openGeom.footerTarget, geom.footerFrom, geom.footerTo],
        ] as const;
        const infoChildStates = infoChildren.map(([target]) =>
          target ? readTransformState(target, false) : undefined,
        );
        const cloneCurrent = copy ? readTransform(copy.clone, true) : undefined;
        const chromeOpacities = openGeom.chrome.map(
          (el) => Number(getComputedStyle(el).opacity) || 0,
        );
        const chromeLateOpacities = openGeom.chromeLate.map(
          (el) => Number(getComputedStyle(el).opacity) || 0,
        );

        // --- Batched writes ---
        for (const animation of animations) {
          animation.cancel();
        }
        if (openingClipped) {
          if (geom.headerLine > 0) {
            clipHost.style.clipPath = `inset(${geom.headerLine - geom.hostTop}px -100vw -100vh -100vw)`;
          }
        } else {
          applyHeaderClip(clipHost, geom.hostTop, geom.headerLine, shellVisualTop);
        }

        const duration = Math.round(Math.max(160, CLOSE_MS * Math.sqrt(progress)));
        const nextAnimations: Array<Animation> = [
          layers.shellBg.animate(
            [
              { transform: shellCurrent },
              { transform: boxTransform(geom.cardRect, geom.panelRect) },
            ],
            { duration, easing: TURNAROUND_EASE, fill: "both" },
          ),
        ];

        if (layers.mediaBg && mediaCurrent && geom.mediaFrom && geom.mediaTo) {
          nextAnimations.push(
            layers.mediaBg.animate(
              [
                { transform: mediaCurrent },
                { transform: boxTransform(geom.mediaFrom, geom.mediaTo) },
              ],
              { duration, easing: TURNAROUND_EASE, fill: "both" },
            ),
          );
        }

        if (openGeom.infoTarget && infoState && geom.infoFrom && geom.infoTo) {
          // `geom.infoTo` was measured while `infoTarget` still held its active
          // opening translation, so subtract `infoState` to recover the resting box.
          const restLeft = geom.infoTo.left - infoState.tx;
          const restTop = geom.infoTo.top - infoState.ty;
          const clippedInfo = infoClipInset(geom.infoFrom, geom.infoTo);
          const animateInfoClip =
            clippedInfo !== undefined ||
            (infoClipCurrent !== undefined && infoClipCurrent !== FULL_INFO_CLIP);
          const fromFrame: Keyframe = { transform: infoState.transform };
          if (animateInfoClip && infoClipCurrent) {
            fromFrame.clipPath = infoClipCurrent;
          }
          const toFrame: Keyframe = {
            transform: shift(geom.infoFrom.left - restLeft, geom.infoFrom.top - restTop),
          };
          if (animateInfoClip) {
            toFrame.clipPath = clippedInfo ?? FULL_INFO_CLIP;
          }
          nextAnimations.push(
            openGeom.infoTarget.animate([fromFrame, toFrame], {
              duration,
              easing: TURNAROUND_EASE,
              fill: "both",
            }),
          );

          if (openGeom.descTarget && descClipCurrent && geom.descFrom && geom.descTo) {
            const clippedDesc = descClipInset(geom.descFrom, geom.descTo);
            if (clippedDesc || descClipCurrent !== FULL_CLIP) {
              nextAnimations.push(
                openGeom.descTarget.animate(
                  [{ clipPath: descClipCurrent }, { clipPath: clippedDesc ?? FULL_CLIP }],
                  { duration, easing: TURNAROUND_EASE, fill: "both" },
                ),
              );
            }
          }

          for (let i = 0; i < infoChildren.length; i += 1) {
            const [target, from, to] = infoChildren[i];
            const state = infoChildStates[i];
            if (
              !target ||
              !state ||
              !from ||
              !to ||
              (from.height <= 0 && to.height <= 0)
            ) {
              continue;
            }
            const { dx, dy } = infoChildShift(
              from,
              to,
              geom.infoFrom,
              geom.infoTo,
              state.tx,
              state.ty,
            );
            if (
              Math.abs(dx) > 0.5 ||
              Math.abs(dy) > 0.5 ||
              state.tx !== 0 ||
              state.ty !== 0
            ) {
              nextAnimations.push(
                target.animate(
                  [{ transform: state.transform }, { transform: shift(dx, dy) }],
                  { duration, easing: TURNAROUND_EASE, fill: "both" },
                ),
              );
            }
          }
        }

        if (
          copy &&
          cloneCurrent &&
          geom.roomRect &&
          geom.mediaFrom &&
          geom.mediaTo &&
          geom.metrics
        ) {
          const { fromTransform } = mediaTransforms(
            geom.metrics,
            geom.roomRect,
            geom.mediaFrom,
            geom.mediaTo,
          );
          nextAnimations.push(
            copy.clone.animate(
              [{ transform: cloneCurrent }, { transform: fromTransform }],
              { duration, easing: TURNAROUND_EASE, fill: "both" },
            ),
          );
        }

        const fadeMs = Math.min(120, Math.max(60, Math.round(duration * 0.3)));
        const fadeOut = (elements: Array<HTMLElement>, opacities: Array<number>) => {
          for (let i = 0; i < elements.length; i += 1) {
            const el = elements[i];
            const opacity = opacities[i];
            if (opacity > 0.01) {
              nextAnimations.push(
                el.animate([{ opacity }, { opacity: 0 }], {
                  duration: fadeMs,
                  easing: TURNAROUND_EASE,
                  fill: "both",
                }),
              );
            } else {
              el.style.opacity = "0";
            }
          }
        };
        fadeOut(openGeom.chrome, chromeOpacities);
        fadeOut(openGeom.chromeLate, chromeLateOpacities);

        const stopScroll = followPageScroll(panel, startX, startY);
        animations = nextAnimations;
        await settled(animations);
        stopScroll();
        return;
      }

      // --- Batched reads before any DOM writes ---
      const startX = window.scrollX;
      const startY = window.scrollY;
      const geom = measureGeometry(card, panel, clipHost, demoSize, cachedMetrics);

      // --- Batched writes ---
      if (handOverFade) {
        handOverFade.animation.cancel();
        handOverFade.clone.remove();
        handOverFade = undefined;
      }

      const back = setupLayers(geom, panel);
      if (geom.roomRect && geom.mediaFrom && geom.mediaTo && geom.metrics) {
        const {
          fromTransform,
          arrived: arrivedTransform,
          home,
        } = mediaTransforms(geom.metrics, geom.roomRect, geom.mediaFrom, geom.mediaTo);
        if (live && !copy && geom.frame) {
          // Fly the already-mounted live demo directly back into the card slot
          // without cloning or re-laying out the thumbnail DOM.
          geom.frame.style.willChange = "transform";
          back.tracks.push({
            element: geom.frame,
            from: { transform: home },
            to: { transform: "translate(0px, 0px) scale(1, 1)" },
          });
        } else if (copy) {
          // Hand-over had not finished yet: reuse the clone already in `layer`.
          if (demo) {
            demo.style.opacity = "0";
          }
          back.tracks.push({
            element: copy.clone,
            from: { transform: fromTransform },
            to: { transform: arrivedTransform },
          });
        } else if (geom.thumbnail && geom.layer) {
          if (demo) {
            demo.style.opacity = "0";
          }
          // The live demo is mounted but cannot fly home itself (an open popup
          // would be left behind in the top layer). Clone the live stage
          // instead of the card thumbnail so the demo flies back exactly as
          // the person left it — modified state included — at its fitted size.
          const liveDemo =
            geom.frame?.querySelector('[data-testid="component-demo"] > *') ?? null;
          const frameClone =
            geom.frame && liveDemo
              ? cloneLiveFrame(geom.frame, geom.layer, geom.roomRect, geom.mediaTo)
              : undefined;
          if (frameClone) {
            back.tracks.push({
              element: frameClone,
              from: { transform: home },
              to: { transform: "translate(0px, 0px) scale(1, 1)" },
            });
          }
          const cloned = frameClone
            ? undefined
            : cloneThumbnail(geom.thumbnail, geom.layer, geom.mediaFrom);
          if (cloned) {
            back.tracks.push({
              element: cloned,
              from: { transform: fromTransform },
              to: { transform: arrivedTransform },
            });
          }
        }
      }

      // Chrome belongs to the resting panel: leave it behind quickly as the
      // shell collapses, rather than letting buttons float outside the surface.
      const fading = back.tracks.filter((track) => track.span);
      back.tracks = back.tracks.filter((track) => !track.span);
      applyHeaderClip(clipHost, geom.hostTop, geom.headerLine, geom.panelRect.top);
      const stopScroll = followPageScroll(panel, startX, startY);
      animations = play(back.tracks, CLOSE_MS, true);
      const fadeMs = Math.min(110, Math.round(CLOSE_MS * 0.3));
      for (const track of fading) {
        animations.push(
          track.element.animate([{ opacity: 1 }, { opacity: 0 }], {
            duration: fadeMs,
            easing: TURNAROUND_EASE,
            fill: "both",
          }),
        );
      }
      await settled(animations);
      stopScroll();
    },
  };
}
