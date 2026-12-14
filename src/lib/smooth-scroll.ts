/**
 * Lenis wheel smoothing for the site. It is an enhancement, so it never competes
 * with the page: the library is its own chunk (cached as an immutable asset),
 * requested only after the page has loaded and the main thread is idle.
 */
async function createLenis() {
  try {
    const { default: Lenis } = await import("lenis");
    new Lenis({
      autoRaf: true,
      // Code panels, the sidebar and component demos keep their own scrolling.
      allowNestedScroll: true,
      anchors: true,
      stopInertiaOnNavigate: true,
      // Modal dialogs lock the page with overflow: hidden on the root element;
      // Lenis would otherwise scroll it behind them.
      virtualScroll: () => document.documentElement.style.overflow !== "hidden",
    });
  } catch {
    // Native scrolling still works. Swallowing also keeps a failed chunk from
    // reaching the stale-deploy reload handler in index.html.
  }
}

function whenIdle() {
  // Safari has no requestIdleCallback.
  if ("requestIdleCallback" in window) {
    window.requestIdleCallback(() => void createLenis());
  } else {
    setTimeout(() => void createLenis(), 1);
  }
}

export function startSmoothScroll() {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    return;
  }
  if (document.readyState === "complete") {
    whenIdle();
  } else {
    window.addEventListener("load", whenIdle, { once: true });
  }
}
