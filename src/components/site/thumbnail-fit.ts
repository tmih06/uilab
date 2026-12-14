/** The width a card lays its demo out at, as wide as the preview gives it. */
export const THUMBNAIL_STAGE = 800;

/**
 * The space the demo really takes on the stage, which is often much narrower.
 * Measured as the union of painted boxes, in unscaled stage coordinates, so
 * absolutely-positioned layers that spill past the demo's own box (a popover
 * over a composer) still count.
 */
export function contentSize(stage: HTMLElement) {
  const rect = stage.getBoundingClientRect();
  const scale = rect.width / stage.offsetWidth || 1;
  // Fixed descendants (a toast viewport) size against the window, not the
  // stage, so their painted boxes say nothing about the demo's footprint.
  const fixedRoots = [...stage.querySelectorAll("*")].filter(
    (element) => getComputedStyle(element).position === "fixed",
  );
  const inFixed = (element: Element) =>
    fixedRoots.some((root) => root === element || root.contains(element));
  let x = Number.POSITIVE_INFINITY;
  let y = Number.POSITIVE_INFINITY;
  let right = Number.NEGATIVE_INFINITY;
  let bottom = Number.NEGATIVE_INFINITY;
  for (const element of stage.querySelectorAll("*")) {
    if (element.classList.contains("sr-only") || inFixed(element)) {
      continue;
    }
    const box = element.getBoundingClientRect();
    if (!box.width && !box.height) {
      continue;
    }
    // Clip to scrollports inside the stage: a carousel's off-screen cards and
    // a code block's scrolled-away lines are not part of the visible demo.
    let { left, top, right: boxRight, bottom: boxBottom } = box;
    let ancestor = element.parentElement;
    let clippedAway = false;
    while (ancestor && ancestor !== stage) {
      const style = getComputedStyle(ancestor);
      const clipsX = /(auto|scroll|hidden|clip)/.test(style.overflowX);
      const clipsY = /(auto|scroll|hidden|clip)/.test(style.overflowY);
      if (clipsX || clipsY) {
        const clip = ancestor.getBoundingClientRect();
        if (clipsX) {
          left = Math.max(left, clip.left);
          boxRight = Math.min(boxRight, clip.right);
        }
        if (clipsY) {
          top = Math.max(top, clip.top);
          boxBottom = Math.min(boxBottom, clip.bottom);
        }
        if (boxRight <= left || boxBottom <= top) {
          clippedAway = true;
          break;
        }
      }
      ancestor = ancestor.parentElement;
    }
    if (clippedAway) {
      continue;
    }
    x = Math.min(x, (left - rect.left) / scale);
    y = Math.min(y, (top - rect.top) / scale);
    right = Math.max(right, (boxRight - rect.left) / scale);
    bottom = Math.max(bottom, (boxBottom - rect.top) / scale);
  }
  if (!Number.isFinite(x)) {
    return {
      x: 0,
      y: 0,
      width: THUMBNAIL_STAGE,
      height: Math.max(stage.offsetHeight, 1),
    };
  }
  return { x, y, width: right - x, height: bottom - y };
}
