import { loadDemo } from "@/components/docs/demo";
import type { CatalogEntry } from "@/lib/catalog";
import { lazyNull } from "@/lib/lazy";
import type { QuickViewTarget } from "./quick-view-dialog";
import { THUMBNAIL_STAGE } from "./thumbnail-fit";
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

/**
 * How tall a component is at full size, read off its thumbnail. Wrappers that
 * only stretch around their one child are looked through.
 */
function measure(root: Element | null) {
  let element = root?.querySelector<HTMLElement>(":scope > *");
  while (element?.children.length === 1) {
    const child = element.querySelector<HTMLElement>(":scope > *");
    if (!child || child.offsetHeight < element.offsetHeight - 4) {
      break;
    }
    element = child;
  }
  return element?.offsetHeight ?? 0;
}

async function demoHeight(card: HTMLElement, slug: string) {
  const drawn = card.querySelector('[data-flight="media"] > div > div');
  if (drawn?.hasChildNodes()) {
    return measure(drawn);
  }
  // Clicked before the card drew its thumbnail: lay the same markup out unseen.
  const html = await loadSnapshot(slug);
  const stage = document.createElement("div");
  stage.style.cssText = `position:absolute;visibility:hidden;left:-9999px;width:${THUMBNAIL_STAGE}px;display:flex;justify-content:center`;
  stage.innerHTML = html ?? "";
  document.body.append(stage);
  const height = measure(stage);
  stage.remove();
  return height;
}

let pending = false;

/** Returns false when no host is mounted, so the caller can navigate instead. */
export function openQuickView(entry: CatalogEntry, origin: HTMLElement, fresh?: boolean) {
  if (!show) {
    return false;
  }
  if (!pending) {
    pending = true;
    // Open only once the code is here, so nothing pops in halfway through the morph.
    void Promise.all([
      demoHeight(origin, entry.slug),
      QuickViewDialog.preload(),
      loadDemo(entry.slug),
    ])
      .then(
        ([height]) => {
          const info = origin.querySelector<HTMLElement>('[data-flight="info"]');
          show?.({
            entry,
            origin,
            fresh,
            infoSize: info && { width: info.offsetWidth, height: info.offsetHeight },
            demoHeight: height,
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
