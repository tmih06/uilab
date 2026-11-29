/**
 * The card-to-preview morph. The surface and the thumbnail grow from the card's
 * shape, the card's text block slides along unchanged, and the controls fade in.
 * Only transforms, clipping and colour move, so nothing reflows. The live demo
 * is not there yet: a copy of the thumbnail travels, and hands over on arrival.
 *
 * Parts are matched by `data-flight` on the card and on the panel.
 */

const EASE = "cubic-bezier(0.4, 0, 0.2, 1)";
const OPEN_MS = 440;
/** Long enough for the component to morph back to its default on the way. */
export const CLOSE_MS = 480;
const HAND_OVER_MS = 180;
/** The width a thumbnail lays its demo out at before scaling it down. */
const THUMBNAIL_STAGE = 600;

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

/** Where `element` sits inside `container`. */
function offsetIn(element: Element, container: Element) {
  const a = element.getBoundingClientRect();
  const b = container.getBoundingClientRect();
  return { x: a.left - b.left, y: a.top - b.top, width: a.width, height: a.height };
}

/** Moves and clips a box so that it begins as the shape of another. */
function reshape(
  from: { width: number; height: number },
  to: { width: number; height: number },
  move: { x: number; y: number },
  radius: number,
) {
  return {
    from: {
      transform: shift(move.x, move.y),
      clipPath: `inset(0px ${to.width - from.width}px ${to.height - from.height}px 0px round ${radius}px)`,
    },
    to: {
      transform: shift(0, 0),
      clipPath: `inset(0px 0px 0px 0px round ${radius}px)`,
    },
  };
}

/** A copy of the card's thumbnail, centred on a point inside the preview. */
function copyThumbnail(thumbnail: Element, layer: HTMLElement, x: number, y: number) {
  const holder = document.createElement("div");
  holder.dataset.entrance = "off";
  Object.assign(holder.style, { position: "absolute", left: `${x}px`, top: `${y}px` });
  holder.append(thumbnail.cloneNode(true));
  layer.replaceChildren(holder);
  return holder;
}

/** Everything that moves between `card` and `panel`. */
function buildTracks(card: HTMLElement, panel: HTMLElement) {
  const tracks: Array<Track> = [];
  const cardRect = card.getBoundingClientRect();
  const panelRect = panel.getBoundingClientRect();
  const surface = reshape(
    cardRect,
    panelRect,
    { x: cardRect.left - panelRect.left, y: cardRect.top - panelRect.top },
    22,
  );
  tracks.push({
    element: panel,
    from: { ...surface.from, backgroundColor: getComputedStyle(card).backgroundColor },
    to: { ...surface.to, backgroundColor: getComputedStyle(panel).backgroundColor },
  });

  // A part inside the panel only has to make up the difference between the layouts.
  const relative = (name: string) => {
    const source = part(card, name);
    const target = part(panel, name);
    if (!source || !target) {
      return undefined;
    }
    const start = offsetIn(source, card);
    const end = offsetIn(target, panel);
    return { source, target, start, end, x: start.x - end.x, y: start.y - end.y };
  };

  const info = relative("info");
  if (info) {
    // Solid on the way: beside a tall demo, the text travels across it.
    tracks.push({
      element: info.target,
      from: {
        transform: shift(info.x, info.y),
        backgroundColor: getComputedStyle(card).backgroundColor,
        borderRadius: "16px",
      },
      to: {
        transform: shift(0, 0),
        backgroundColor: getComputedStyle(panel).backgroundColor,
        borderRadius: "16px",
      },
    });

    // The preview shows the whole description: its extra lines unroll, and what
    // sits below slides down from where the card had it.
    const within = (name: string) => {
      const source = part(card, name);
      const target = part(panel, name);
      return source && target
        ? {
            target,
            start: offsetIn(source, info.source),
            end: offsetIn(target, info.target),
          }
        : undefined;
    };
    const description = within("description");
    if (description) {
      const hidden = description.end.height - description.start.height;
      tracks.push({
        element: description.target,
        from: { clipPath: `inset(0px 0px ${hidden}px 0px)` },
        to: { clipPath: "inset(0px 0px 0px 0px)" },
      });
    }
    for (const name of ["tags", "footer"]) {
      const moved = within(name);
      if (moved) {
        const { target, start, end } = moved;
        tracks.push({
          element: target,
          from: { transform: shift(start.x - end.x, start.y - end.y) },
          to: { transform: shift(0, 0) },
        });
      }
    }
  }

  let copy: { holder: HTMLElement; arrived: string; home: string } | undefined;
  const media = relative("media");
  if (media) {
    tracks.push({
      element: media.target,
      ...reshape(media.start, media.end, media, 16),
    });
    const thumbnail = media.source.querySelector<HTMLElement>(":scope > div > div");
    const layer = part(panel, "media-copy");
    const frame = part(panel, "frame");
    if (thumbnail && layer && frame) {
      const scale = thumbnail.getBoundingClientRect().width / THUMBNAIL_STAGE;
      const room = offsetIn(frame, media.target);
      const fitted = Math.min(
        1,
        (room.width - 32) / THUMBNAIL_STAGE,
        room.height / thumbnail.offsetHeight,
      );
      const x = media.start.width / 2;
      const y = media.start.height / 2;
      const holder = copyThumbnail(thumbnail, layer, x, y);
      const arrived = `${shift(room.x + room.width / 2 - x, room.y + room.height / 2 - y)} scale(${fitted / scale})`;
      tracks.push({
        element: holder,
        from: { transform: `${shift(0, 0)} scale(1)` },
        to: { transform: arrived },
      });
      // Where the live component ends up so as to lie exactly over the thumbnail.
      const home = `${shift(x - room.x - room.width / 2, y - room.y - room.height / 2)} scale(${scale / fitted})`;
      copy = { holder, arrived, home };
    }
  }

  for (const element of panel.querySelectorAll<HTMLElement>('[data-flight="chrome"]')) {
    tracks.push({ element, from: { opacity: 0 }, to: { opacity: 1 }, span: [0.4, 1] });
  }

  return { tracks, copy };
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

/** Opens from `card` into `panel` right away. */
export function createMorph(card: HTMLElement, panel: HTMLElement) {
  const demo = part(panel, "demo");
  const opening = buildTracks(card, panel);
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
    // At rest the panel needs none of it; the copy holds its place for the demo.
    if (copy) {
      copy.holder.style.transform = copy.arrived;
    }
    for (const animation of animations) {
      animation.cancel();
    }
    animations = [];
    return true;
  });

  return {
    /** Resolves true once the panel has opened, false if it was closed first. */
    arrived,

    /** Fades from the copy to the live demo, which has to be rendered by now. */
    handOver() {
      if (closing || !demo || !copy) {
        return;
      }
      const { holder } = copy;
      copy = undefined;
      demo.style.opacity = "";
      demo.animate([{ opacity: 0 }, { opacity: 1 }], HAND_OVER_MS);
      const fade = holder.animate([{ opacity: 1 }, { opacity: 0 }], {
        duration: HAND_OVER_MS,
        fill: "forwards",
      });
      void settled([fade]).then(() => holder.remove());
    },

    /**
     * Resolves once the panel looks exactly like the card again. `live` flies
     * the component itself back, handing over to the thumbnail only on arrival.
     */
    async close(live: boolean) {
      closing = true;
      if (animations.length > 0) {
        // Still opening: turn around from wherever it has got to.
        for (const animation of animations) {
          animation.reverse();
        }
      } else {
        const back = buildTracks(card, panel);
        const frame = part(panel, "frame");
        if (live && !copy && frame && back.copy) {
          const { holder, home } = back.copy;
          back.tracks.push(
            { element: frame, from: { transform: home }, to: { transform: "none" } },
            { element: frame, from: { opacity: 0 }, to: { opacity: 1 }, span: [0, 0.2] },
            { element: holder, from: { opacity: 1 }, to: { opacity: 0 }, span: [0, 0.2] },
          );
        } else if (demo && back.copy) {
          demo.style.opacity = "0";
        }
        animations = play(back.tracks, CLOSE_MS, true);
      }
      await settled(animations);
    },
  };
}
