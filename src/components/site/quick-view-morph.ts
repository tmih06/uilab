/**
 * The card-to-preview morph. Pure GPU compositor transforms and opacity only
 * (zero clip-path animations, zero layout thrash): flat surface/media layers
 * reshape from the card's exact bounds to the preview's, the thumbnail clone
 * glides on a single flat transform, the info block slides over cleanly, and
 * the controls fade in. The live demo mounts once the panel lands and takes
 * over seamlessly behind the snapshot.
 *
 * Parts are matched by `data-flight` on the card and on the panel.
 */

import { contentSize, fitStageScale, THUMBNAIL_STAGE } from "./thumbnail-fit";

// Smooth zero-velocity launch with a calm settle — no flick, snap or jitter.
const EASE = "cubic-bezier(0.38, 0, 0.18, 1)";
const OPEN_MS = 400;
/** Slightly faster exit than entrance, with room for theme blends. */
export const CLOSE_MS = 380;
const HAND_OVER_MS = 150;

type Track = {
  element: HTMLElement;
  from: Keyframe;
  to: Keyframe;
  /** Part of the opening this track runs in; the whole of it when it travels. */
  span?: [start: number, end: number];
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

/** Reads cached thumbnail fit metrics in O(1), falling back to measurement if absent. */
function readThumbnailMetrics(
  thumbnail: HTMLElement,
  demoSize?: { width: number; height: number },
) {
  const scale = Number(thumbnail.dataset.scale);
  const cx = Number(thumbnail.dataset.cx);
  const cy = Number(thumbnail.dataset.cy);
  const w = Number(thumbnail.dataset.w);
  const h = Number(thumbnail.dataset.h);
  if (scale > 0 && Number.isFinite(cx) && Number.isFinite(cy) && w > 0 && h > 0) {
    return { scale, cx, cy, w, h };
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

/** Everything that moves between `card` and `panel` (all reads batched before writes). */
function buildTracks(
  card: HTMLElement,
  panel: HTMLElement,
  demoSize?: { width: number; height: number },
) {
  // --- Reads ---
  const cardRect = card.getBoundingClientRect();
  const panelRect = panel.getBoundingClientRect();

  const infoSource = part(card, "info");
  const infoTarget = part(panel, "info");
  const infoFrom = infoSource?.getBoundingClientRect();
  const infoTo = infoTarget?.getBoundingClientRect();

  const mediaSource = part(card, "media");
  const mediaTarget = part(panel, "media");
  const mediaFrom = mediaSource?.getBoundingClientRect();
  const mediaTo = mediaTarget?.getBoundingClientRect();

  const thumbnail = mediaSource?.querySelector<HTMLElement>(":scope > div > div");
  const layer = part(panel, "media-copy");
  const frame = part(panel, "frame");
  const roomRect = frame?.getBoundingClientRect();
  const metrics =
    thumbnail && layer && frame && roomRect && mediaFrom && mediaTo
      ? readThumbnailMetrics(thumbnail, demoSize)
      : undefined;

  const chrome = [...panel.querySelectorAll<HTMLElement>('[data-flight="chrome"]')];
  const chromeLate = [
    ...panel.querySelectorAll<HTMLElement>('[data-flight="chrome-late"]'),
  ];

  // --- Writes ---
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
    from: {
      transform: `${shift(cardRect.left - panelRect.left, cardRect.top - panelRect.top)} scale(${cardRect.width / Math.max(panelRect.width, 1)}, ${cardRect.height / Math.max(panelRect.height, 1)})`,
    },
    to: {
      transform: "translate(0px, 0px) scale(1, 1)",
    },
  });

  if (infoTarget && infoFrom && infoTo) {
    infoTarget.style.backgroundColor = "var(--surface)";
    infoTarget.style.borderRadius = "16px";
    infoTarget.style.willChange = "transform";
    cleanups.push(() => {
      infoTarget.style.backgroundColor = "";
      infoTarget.style.borderRadius = "";
      infoTarget.style.willChange = "";
    });
    const dx = infoFrom.left - infoTo.left;
    const dy = infoFrom.top - infoTo.top;
    if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) {
      tracks.push({
        element: infoTarget,
        from: { transform: shift(dx, dy) },
        to: { transform: shift(0, 0) },
      });
    }
  }

  if (mediaTarget && mediaFrom && mediaTo) {
    const mediaBg = createBgLayer("1rem", "var(--surface-inset)");
    mediaTarget.prepend(mediaBg);
    mediaTarget.style.backgroundColor = "transparent";
    mediaTarget.style.overflow = "visible";
    cleanups.push(() => {
      mediaBg.remove();
      mediaTarget.style.backgroundColor = "";
      mediaTarget.style.overflow = "";
    });
    tracks.push({
      element: mediaBg,
      from: {
        transform: `${shift(mediaFrom.left - mediaTo.left, mediaFrom.top - mediaTo.top)} scale(${mediaFrom.width / Math.max(mediaTo.width, 1)}, ${mediaFrom.height / Math.max(mediaTo.height, 1)})`,
      },
      to: {
        transform: "translate(0px, 0px) scale(1, 1)",
      },
    });
  }

  let copy: { clone: HTMLElement; arrived: string; home: string } | undefined;
  if (thumbnail && layer && roomRect && mediaFrom && mediaTo && metrics) {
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
    const fromTransform = `${shift(startX - metrics.cx * metrics.scale, startY - metrics.cy * metrics.scale)} scale(${metrics.scale})`;
    const arrived = `${shift(endX - metrics.cx * stageScale, endY - metrics.cy * stageScale)} scale(${stageScale})`;
    // Where the live component ends up so as to lie exactly over the card thumbnail.
    const home = `${shift(startX - endX, startY - endY)} scale(${metrics.scale / stageScale})`;

    const cloned = thumbnail.cloneNode(true);
    if (isHtmlElement(cloned)) {
      cloned.dataset.entrance = "off";
      cloned.classList.add("[&_*]:animate-none!", "[&_*]:transition-none!");
      Object.assign(cloned.style, {
        top: "0px",
        left: "0px",
        transform: "",
        transformOrigin: "0 0",
        willChange: "transform, opacity",
      });
      layer.replaceChildren(cloned);

      tracks.push({
        element: cloned,
        from: { transform: fromTransform },
        to: { transform: arrived },
      });
      copy = { clone: cloned, arrived, home };
    }
  }

  for (const element of chrome) {
    tracks.push({
      element,
      from: { opacity: 0 },
      to: { opacity: 1 },
      span: [0.4, 1],
    });
  }
  for (const element of chromeLate) {
    tracks.push({
      element,
      from: { opacity: 0 },
      to: { opacity: 1 },
      span: [0.68, 1],
    });
  }

  return {
    tracks,
    copy,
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

/** Keeps a closing panel riding along with page scroll so it lands on its card. */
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
  const openScrollX = window.scrollX;
  const openScrollY = window.scrollY;
  const opening = buildTracks(card, panel, demoSize);
  let animations = play(opening.tracks, OPEN_MS, false);
  let copy = opening.copy;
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
    opening.cleanup();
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
      void settled([fade]).then(() => clone.remove());
    },

    /**
     * Resolves once the panel looks exactly like the card again. `live` flies
     * the component itself back, handing over to the thumbnail only on arrival.
     */
    async close(live: boolean) {
      closing = true;
      if (animations.length > 0) {
        // Still opening: turn around from wherever it has got to.
        const stopScroll = followPageScroll(panel, openScrollX, openScrollY);
        for (const animation of animations) {
          animation.reverse();
        }
        await settled(animations);
        stopScroll();
        return;
      }
      const startX = window.scrollX;
      const startY = window.scrollY;
      const back = buildTracks(card, panel, demoSize);
      const frame = part(panel, "frame");
      if (live && !copy && frame && back.copy) {
        const { clone, home } = back.copy;
        back.tracks.push(
          { element: frame, from: { transform: home }, to: { transform: "none" } },
          { element: frame, from: { opacity: 0 }, to: { opacity: 1 }, span: [0, 0.2] },
          { element: clone, from: { opacity: 1 }, to: { opacity: 0 }, span: [0, 0.2] },
        );
      } else if (demo && back.copy) {
        demo.style.opacity = "0";
      }
      const stopScroll = followPageScroll(panel, startX, startY);
      animations = play(back.tracks, CLOSE_MS, true);
      await settled(animations);
      stopScroll();
    },
  };
}
