import { flushSync } from "react-dom";
import { CSS_EASE_OUT } from "@/lib/motion-tokens";

type Box = { left: number; top: number; width: number; height: number };
type Surface = { element: HTMLElement; box: Box };
/** A morph in flight: what is visible now, and how to end it early. */
type Running = { visible: Array<HTMLElement>; finish: () => void };

// The card-to-preview curve: it spreads the travel over the whole duration.
const EASING = "cubic-bezier(0.4, 0, 0.2, 1)";
const DURATION = 420;
/** Old contents leave in this time, then new ones arrive. */
const LEAVE = 90;
const MORPH = "preview-morph";
/** More surfaces than this is a list, not a shape worth following. */
const MOST = 12;

const running = new WeakMap<HTMLElement, Running>();

/** The surfaces that change shape: the outermost Shells, else the component's roots. */
function surfaces(stage: HTMLElement) {
  const shells = [...stage.querySelectorAll<HTMLElement>("[data-shell]")].filter(
    (shell) => !shell.parentElement?.closest("[data-shell]"),
  );
  return shells.length > 0
    ? shells
    : [...stage.querySelectorAll<HTMLElement>(":scope > *")];
}

/** The scale the stage applies to the room itself, apart from anything above it. */
const ownScale = (room: HTMLElement) =>
  new DOMMatrixReadOnly(getComputedStyle(room).transform).a || 1;

/**
 * An element's box measured from the middle of the room. It stays true while the
 * whole preview is moving or being scaled, as it is on the way back to its card.
 */
function placeOf(room: HTMLElement, element: Element): Box {
  const outer = room.getBoundingClientRect();
  const inner = element.getBoundingClientRect();
  const k = ownScale(room) / (outer.width / room.offsetWidth || 1);
  return {
    left: (inner.left - outer.left - outer.width / 2) * k,
    top: (inner.top - outer.top - outer.height / 2) * k,
    width: inner.width * k,
    height: inner.height * k,
  };
}

/** A placed box in the room's own layout pixels, at whatever scale it has now. */
function within(room: HTMLElement, box: Box): Box {
  const scale = ownScale(room);
  return {
    left: box.left / scale + room.offsetWidth / 2,
    top: box.top / scale + room.offsetHeight / 2,
    width: box.width / scale,
    height: box.height / scale,
  };
}

/** Holds an element at a size, whatever its classes and its flex parent say. */
function sized({ width, height }: Box): Keyframe {
  const w = `${width}px`;
  const h = `${height}px`;
  return {
    width: w,
    minWidth: w,
    maxWidth: w,
    height: h,
    minHeight: h,
    maxHeight: h,
    flexShrink: 0,
    overflow: "clip",
  };
}

const placed = (box: Box): Keyframe => ({
  ...sized(box),
  left: `${box.left}px`,
  top: `${box.top}px`,
});

const timing = { id: MORPH, duration: DURATION, easing: EASING, fill: "both" } as const;

const fadeIn = (element: Element, delay = 0) =>
  element.animate([{ opacity: 0 }, { opacity: 1 }], {
    delay,
    duration: 180,
    easing: CSS_EASE_OUT,
    fill: "backwards",
  });

const cloned = (element: HTMLElement) =>
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- a clone of an element is an element
  element.cloneNode(true) as HTMLElement;

/** A picture of an element that can be moved about on its own. */
function copyOf(element: HTMLElement) {
  const copy = cloned(element);
  // A copied radio of the same name would take the check from the real one.
  for (const field of copy.querySelectorAll("[name]")) {
    field.removeAttribute("name");
  }
  Object.assign(copy.style, {
    position: "absolute",
    margin: "0",
    boxSizing: "border-box",
    visibility: "visible",
    transition: "none",
  });
  return copy;
}

const pin = (copy: HTMLElement, box: Box) => Object.assign(copy.style, placed(box));

/** Which of `count` surfaces goes with surface `index` of `total`. */
const partner = (index: number, total: number, count: number) =>
  total === 1
    ? Math.floor((count - 1) / 2)
    : Math.round((index * (count - 1)) / (total - 1));

/** Ends a resize that is still running. */
function settle(stage: HTMLElement) {
  for (const animation of stage.parentElement?.getAnimations() ?? []) {
    if (animation.id === MORPH) {
      animation.cancel();
    }
  }
}

/** How wide the component draws itself, which is often less than the room it has. */
const drawnWidth = (stage: HTMLElement) =>
  Math.max(0, ...surfaces(stage).map((element) => element.offsetWidth));

/**
 * Narrows or widens the room around components that stay, between the widths they
 * draw at. One animation on the room: everything in it reflows together and stays
 * centred, however many surfaces there are.
 */
function resize(stage: HTMLElement, from: number) {
  const room = stage.parentElement;
  const to = drawnWidth(stage);
  if (!room || from === to) {
    return;
  }
  const padding = room.offsetWidth - stage.offsetWidth;
  room.animate([{ maxWidth: `${from + padding}px` }, { maxWidth: `${to + padding}px` }], {
    ...timing,
    fill: "none",
  });
}

/**
 * Replaced surfaces divide into their successors, or merge into them: one frame
 * clones itself into three, and three close up into one.
 */
function divide(stage: HTMLElement, before: Array<Surface>, after: Array<HTMLElement>) {
  const host = stage.parentElement ?? stage;
  const { position } = host.style;
  host.style.position = "relative";
  const layer = document.createElement("div");
  layer.dataset.morphLayer = "";
  // Copies are pictures: no entrance of their own, nothing to focus or read out.
  layer.dataset.entrance = "off";
  layer.dir = stage.dir;
  layer.inert = true;
  layer.setAttribute("aria-hidden", "true");
  Object.assign(layer.style, { position: "absolute", inset: "0", pointerEvents: "none" });

  const old = before.map(({ element, box }) => ({ copy: copyOf(element), box }));
  host.append(layer);
  for (const { copy, box } of old) {
    pin(copy, within(host, box));
    layer.append(copy);
  }
  for (const element of after) {
    element.style.visibility = "hidden";
  }

  const state: Running = {
    visible: old.map(({ copy }) => copy),
    finish: () => undefined,
  };
  let frame = 0;
  let over = false;
  state.finish = () => {
    if (over) {
      return;
    }
    over = true;
    cancelAnimationFrame(frame);
    layer.remove();
    host.style.position = position;
    for (const element of after) {
      element.style.visibility = "";
    }
    running.delete(stage);
  };
  running.set(stage, state);

  const play = () => {
    const from = old.map(({ box }) => within(host, box));
    const to = after.map((element) => within(host, placeOf(host, element)));
    const sources = after.map((_, i) => partner(i, after.length, old.length));
    const moves: Array<Animation> = [];

    // The new surfaces, farthest travellers first so they emerge from underneath.
    const arriving = after
      .map((element, i) => {
        const start = from[sources[i]];
        return { element, i, start, travel: Math.abs(to[i].top - start.top) };
      })
      .sort((a, b) => b.travel - a.travel);
    // The nearest successor of each old surface takes its place, so its contents
    // wait for the old ones to leave. The rest are whole from the first frame.
    const heirs = new Map(arriving.map(({ i }) => [sources[i], i]));
    const fresh = arriving.map(({ element, i, start }) => {
      const copy = copyOf(element);
      pin(copy, start);
      layer.append(copy);
      moves.push(copy.animate([placed(start), placed(to[i])], timing));
      if (heirs.get(sources[i]) === i) {
        for (const content of copy.children) {
          fadeIn(content, LEAVE);
        }
      }
      return copy;
    });

    const followed = new Set(sources);
    // The old ones go along. One the new surfaces come from lies on top while its
    // contents leave, so old and new text are never on screen together.
    for (const [i, { copy }] of old.entries()) {
      const target = to[partner(i, old.length, after.length)];
      moves.push(copy.animate([placed(from[i]), placed(target)], timing));
      if (followed.has(i)) {
        layer.append(copy);
        for (const content of copy.children) {
          content.animate([{ opacity: 1 }, { opacity: 0 }], {
            duration: LEAVE,
            fill: "both",
          });
        }
        copy.animate([{ opacity: 1 }, { opacity: 0 }], {
          delay: LEAVE,
          duration: 1,
          fill: "both",
        });
      } else {
        // One of several closing up: stays solid, underneath, until it is covered.
        layer.prepend(copy);
      }
    }
    state.visible = fresh;
    void Promise.all(moves.map((move) => move.finished)).then(
      state.finish,
      () => undefined,
    );
  };

  // Two frames for the new component to measure and draw itself before its picture.
  frame = requestAnimationFrame(() => {
    frame = requestAnimationFrame(play);
  });
}

/**
 * Applies `update` and morphs the component from its old shape to its new one.
 * `instant` is for the keyboard.
 */
export function morphPreview(
  stage: HTMLElement | null,
  update: () => void,
  instant: boolean,
) {
  const current = stage ? running.get(stage) : undefined;
  if (instant || !stage) {
    current?.finish();
    if (stage) {
      settle(stage);
    }
    update();
    return;
  }
  // Mid-morph, what is on screen is the starting point of the next one.
  const visible = current?.visible ?? surfaces(stage);
  const room = stage.parentElement ?? stage;
  const before = visible.map((element) => ({
    element: cloned(element),
    box: placeOf(room, element),
    source: element,
  }));
  current?.finish();
  // Read before a running resize is cancelled, so the next carries on from there.
  const width = drawnWidth(stage);
  settle(stage);
  flushSync(update);

  const after = surfaces(stage);
  const kept = before.every(({ source }, i) => after[i] === source);
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (still) {
    if (!kept) {
      for (const element of after) {
        fadeIn(element);
      }
    }
  } else if (kept && after.length === before.length) {
    resize(stage, width);
  } else if (before.length > 0 && after.length > 0) {
    if (before.length <= MOST && after.length <= MOST) {
      divide(stage, before, after);
    }
  }
}
