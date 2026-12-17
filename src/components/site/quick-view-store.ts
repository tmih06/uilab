import { loadDemo } from "@/components/docs/demo";
import type { CatalogEntry } from "@/lib/catalog";
import { lazyNull } from "@/lib/lazy";
import type { QuickViewTarget } from "./quick-view-dialog";
import { contentSize, THUMBNAIL_STAGE } from "./thumbnail-fit";
import { loadSnapshot } from "./thumbnail-snapshot";

export const QuickViewDialog = lazyNull<{ target: QuickViewTarget }>(async () => ({
  default: (await import("./quick-view-dialog")).QuickViewDialog,
}));

let quickViewOpen = false;
const openListeners = new Set<() => void>();

/** useSyncExternalStore subscription for whether a quick view is open. */
export function subscribeQuickViewOpen(onChange: () => void) {
  openListeners.add(onChange);
  return () => {
    openListeners.delete(onChange);
  };
}

export function isQuickViewOpen() {
  return quickViewOpen;
}

/** Opening a preview stops every card walkthrough behind it. */
export function setQuickViewOpen(open: boolean) {
  if (quickViewOpen === open) {
    return;
  }
  quickViewOpen = open;
  for (const listener of openListeners) {
    listener();
  }
}

let show: ((target: QuickViewTarget) => void) | undefined;

/** Fetches the dialog ahead of a click, so the first morph does not wait for it. */
export function preloadQuickView() {
  void QuickViewDialog.preload().catch(() => undefined);
}

/** Registers the mounted host; returns the matching unregister. */
export function connectQuickView(host: (target: QuickViewTarget) => void) {
  show = host;
  return () => {
    show = undefined;
  };
}

/** Measures prerendered markup offscreen at a given stage width. */
async function measureOffscreen(slug: string, stageWidth: number) {
  const html = await loadSnapshot(slug);
  if (!html) {
    return null;
  }
  const stage = document.createElement("div");
  stage.dataset.entrance = "off";
  stage.style.cssText = `position:fixed;left:-9999px;top:0;width:${stageWidth}px;padding:0 16px;box-sizing:border-box;display:flex;justify-content:center;pointer-events:none`;
  stage.innerHTML = html;
  document.body.append(stage);
  const { width, height } = contentSize(stage);
  stage.remove();
  return { width, height };
}

/**
 * How wide and tall a component is at the width the preview will actually give
 * it: 800px on desktop (read directly off its thumbnail), or the narrower
 * stacked stage width on phones and tablets so responsive reflow is accounted for.
 */
async function demoSize(card: HTMLElement, slug: string) {
  const stacked = window.innerWidth < 1024;
  if (stacked) {
    const stageWidth = Math.min(THUMBNAIL_STAGE, Math.max(280, window.innerWidth - 28));
    const measured = await measureOffscreen(slug, stageWidth);
    if (measured) {
      return measured;
    }
  }
  const drawn = card.querySelector<HTMLElement>('[data-flight="media"] > div > div');
  if (drawn) {
    const w = Number(drawn.dataset.w);
    const h = Number(drawn.dataset.h);
    if (w > 0 && h > 0) {
      return { width: w, height: h };
    }
    if (drawn.dataset.media !== "baked" && drawn.hasChildNodes()) {
      const { width, height } = contentSize(drawn);
      return { width, height };
    }
  }
  const baked = window.__uilabThumbnails?.[slug];
  if (baked && baked.w > 0 && baked.h > 0) {
    return { width: baked.w, height: baked.h };
  }
  // Clicked before the card drew its thumbnail: lay the same markup out unseen.
  return (await measureOffscreen(slug, THUMBNAIL_STAGE)) ?? { width: 0, height: 0 };
}

let pending = false;

/** Returns false when no host is mounted, so the caller can navigate instead. */
export function openQuickView(entry: CatalogEntry, origin: HTMLElement, fresh?: boolean) {
  if (!show) {
    return false;
  }
  if (!pending) {
    pending = true;
    const scrollX = window.scrollX;
    const scrollY = window.scrollY;
    // Open only once the code is here, so nothing pops in halfway through the morph.
    void Promise.all([
      demoSize(origin, entry.slug),
      QuickViewDialog.preload(),
      loadDemo(entry.slug),
    ])
      .then(
        ([size]) => {
          // If the user scrolled away while the preview was loading, skip opening it.
          if (
            Math.abs(window.scrollY - scrollY) > 24 ||
            Math.abs(window.scrollX - scrollX) > 24
          ) {
            return;
          }
          const info = origin.querySelector<HTMLElement>('[data-flight="info"]');
          show?.({
            entry,
            origin,
            fresh,
            infoSize: info && { width: info.offsetWidth, height: info.offsetHeight },
            demoSize: size,
            id: Date.now(),
          });
        },
        () => window.location.assign(`/components/${entry.slug}`),
      )
      .finally(() => {
        pending = false;
      });
  }
  return true;
}
