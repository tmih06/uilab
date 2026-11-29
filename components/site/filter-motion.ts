import type { RefObject } from "react";
import { useLayoutEffect, useRef } from "react";

const EASE_TRAVEL = "cubic-bezier(0.45, 0, 0.1, 1)";
const EASE_ARRIVE = "cubic-bezier(0.25, 0.8, 0.25, 1)";

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Shows the matching children of a grid. Cards that drop out fade back, the ones
 * that stay glide to their new place, new ones rise in and the height eases.
 * The hook owns each child's `hidden` attribute, so React must not set it.
 */
export function useGridMotion(
  matches: ReadonlyArray<boolean>,
  shouldAnimate: () => boolean,
) {
  const grid = useRef<HTMLUListElement>(null);
  const key = matches.map(Number).join("");

  useLayoutEffect(() => {
    const list = grid.current;
    if (!list) {
      return;
    }
    const items = Array.from(list.querySelectorAll<HTMLElement>(":scope > li"));
    const shows = new Set(items.filter((_, index) => key[index] === "1"));
    const before = items.filter((item) => !item.hidden);
    const leaving = before.filter((item) => !shows.has(item));
    const staying = before.filter((item) => shows.has(item));
    const entering = items.filter((item) => item.hidden && shows.has(item));
    if (leaving.length === 0 && entering.length === 0) {
      return;
    }

    const mutate = () => {
      for (const item of leaving) {
        item.hidden = true;
      }
      for (const item of entering) {
        item.hidden = false;
        // The card's own load-in animation would replay and fight this one.
        const card = item.querySelector<HTMLElement>(":scope > *");
        if (card) {
          card.style.animation = "none";
        }
      }
    };
    if (!shouldAnimate() || reducedMotion()) {
      mutate();
      return;
    }

    const running: Array<Animation> = [];
    const play = (
      element: HTMLElement,
      frames: PropertyIndexedKeyframes,
      options: KeyframeAnimationOptions,
    ) => {
      const animation = element.animate(frames, options);
      running.push(animation);
      return animation;
    };
    let cancelled = false;
    const firstRects = staying.map((item) => item.getBoundingClientRect());
    const heightBefore = list.getBoundingClientRect().height;

    const run = async () => {
      if (leaving.length > 0) {
        const exits = leaving.map(
          (item) =>
            play(
              item,
              { opacity: [1, 0], transform: ["none", "scale(0.94)"] },
              { duration: 170, easing: EASE_TRAVEL, fill: "forwards" },
            ).finished,
        );
        try {
          await Promise.all(exits);
        } catch {
          return; // a newer filter cancelled this one
        }
      }
      if (cancelled) {
        return;
      }
      mutate();
      const heightAfter = list.getBoundingClientRect().height;

      staying.forEach((item, index) => {
        const from = firstRects[index];
        if (!from) {
          return;
        }
        const to = item.getBoundingClientRect();
        const x = from.left - to.left;
        const y = from.top - to.top;
        if (Math.abs(x) >= 1 || Math.abs(y) >= 1) {
          play(
            item,
            { transform: [`translate(${x}px, ${y}px)`, "none"] },
            { duration: 460, easing: EASE_TRAVEL },
          );
        }
      });
      entering.forEach((item, index) => {
        play(
          item,
          { opacity: [0, 1], transform: ["translateY(16px) scale(0.96)", "none"] },
          {
            duration: 480,
            delay: 140 + Math.min(index * 50, 350),
            easing: EASE_ARRIVE,
            fill: "backwards",
          },
        );
      });
      if (Math.abs(heightAfter - heightBefore) > 1) {
        play(
          list,
          { height: [`${heightBefore}px`, `${heightAfter}px`] },
          { duration: 460, easing: EASE_TRAVEL },
        );
      }
    };
    void run();

    return () => {
      cancelled = true;
      for (const animation of running) {
        animation.cancel();
      }
    };
  }, [key, shouldAnimate]);

  return grid;
}

/**
 * A slot holding stacked `[data-variant]` children, one of them `[data-active]`.
 * CSS cross-fades them; this slides `follower`, the content below the slot, from
 * where the old variant left it, so no layout property has to animate.
 */
export function useMorph(
  activeKey: string,
  follower: RefObject<HTMLElement | null>,
  shouldAnimate: () => boolean,
) {
  const slot = useRef<HTMLDivElement>(null);
  const last = useRef({ key: activeKey, height: 0 });
  const slide = useRef<Animation | null>(null);

  useLayoutEffect(() => {
    const element = slot.current;
    if (!element) {
      return;
    }
    // Rows rewrap with the window, which changes where the next slide starts.
    const observer = new ResizeObserver(() => {
      last.current.height = element.offsetHeight;
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useLayoutEffect(() => {
    const element = slot.current;
    const below = follower.current;
    if (!element || !below) {
      return;
    }
    const previous = last.current;
    const height = element.offsetHeight;
    last.current = { key: activeKey, height };
    if (previous.key === activeKey) {
      return;
    }
    // A slide still in flight continues from wherever it has got to.
    const offset = new DOMMatrix(getComputedStyle(below).transform).m42;
    slide.current?.cancel();
    if (!shouldAnimate() || reducedMotion()) {
      return;
    }

    const distance = previous.height + offset - height;
    if (distance !== 0) {
      slide.current = below.animate(
        { transform: [`translateY(${distance}px)`, "none"] },
        { duration: 520, easing: EASE_TRAVEL },
      );
    }
    const leaving = element.querySelector<HTMLElement>(
      `:scope > [data-variant="${previous.key}"]`,
    );
    leaving?.setAttribute("data-leaving", "");
    // The arriving row's pills settle in one after another.
    element
      .querySelectorAll<HTMLElement>(":scope > [data-active] a")
      .forEach((pill, index) => {
        pill.animate(
          { opacity: [0, 1], transform: ["translateY(8px) scale(0.94)", "none"] },
          {
            duration: 420,
            delay: 120 + index * 45,
            easing: EASE_ARRIVE,
            fill: "backwards",
          },
        );
      });
    const timer = window.setTimeout(() => leaving?.removeAttribute("data-leaving"), 600);
    return () => {
      window.clearTimeout(timer);
      leaving?.removeAttribute("data-leaving");
    };
  }, [activeKey, follower, shouldAnimate]);

  return slot;
}
