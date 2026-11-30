import type { MouseEvent } from "react";

/** Scrolls the demo's own scroll box to a target, never the page around it. */
function reveal(stage: HTMLElement, id: string, instant: boolean) {
  const target = stage.querySelector(`#${CSS.escape(id)}`);
  let box = target?.parentElement;
  if (!target) {
    return;
  }
  while (box && box !== stage) {
    if (
      box.scrollHeight > box.clientHeight &&
      /auto|scroll/.test(getComputedStyle(box).overflowY)
    ) {
      // The stage may be scaled to fit, so rects are not in scroll pixels.
      const scale = box.getBoundingClientRect().height / box.offsetHeight || 1;
      const offset = target.getBoundingClientRect().top - box.getBoundingClientRect().top;
      box.scrollBy({ top: offset / scale, behavior: instant ? "instant" : "smooth" });
      return;
    }
    box = box.parentElement;
  }
}

const isElement = (target: EventTarget): target is Element => "closest" in target;

/**
 * Keeps links in a live demo from leaving the preview. Goes on the stage's
 * `onClick`, so the component's own handlers have already run. Modified clicks
 * still open a new tab, as they are asked to.
 */
export function containNavigation(event: MouseEvent<HTMLElement>) {
  const link = isElement(event.target) ? event.target.closest("a[href]") : null;
  if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
    return;
  }
  event.preventDefault();
  // Smooth scrolling listens on the window and would move the page to a hash.
  event.stopPropagation();
  const href = link.getAttribute("href") ?? "";
  if (href.startsWith("#") && href.length > 1) {
    reveal(
      event.currentTarget,
      href.slice(1),
      event.detail === 0 || window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    );
  }
}
