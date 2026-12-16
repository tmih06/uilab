/** The width a card lays its demo out at, as wide as the preview gives it. */
export const THUMBNAIL_STAGE = 800;

/**
 * Scales a demo to fit whole inside a card frame. Shrinks anything larger than
 * the padded box so nothing is cut off, and scales small demos up toward a
 * balanced footprint without bloating medium-sized components.
 */
export function fitCardScale(
  width: number,
  height: number,
  availW: number,
  availH: number,
) {
  const fit = Math.min(availW / width, availH / height);
  if (fit < 1) {
    return fit;
  }
  const target = Math.min((availW * 0.72) / width, (availH * 0.72) / height);
  return Math.max(1, Math.min(target, 1.65));
}

/**
 * Scales a demo to fit whole inside the preview panel stage. Shrinks anything
 * larger than the stage so nothing clips, and scales small demos up toward a
 * balanced footprint so they fill the panel with confidence.
 */
export function fitStageScale(
  width: number,
  height: number,
  availW: number,
  availH: number,
) {
  const fit = Math.min(availW / width, availH / height);
  if (fit < 1) {
    return fit;
  }
  const target = Math.min((availW * 0.65) / width, (availH * 0.65) / height);
  return Math.max(1, Math.min(target, 2.2));
}

const PAINTED_TAGS = new Set([
  "SVG",
  "CANVAS",
  "IMG",
  "VIDEO",
  "INPUT",
  "TEXTAREA",
  "SELECT",
  "BUTTON",
  "HR",
]);

function hasColor(value: string) {
  if (!value || value === "transparent" || value === "rgba(0, 0, 0, 0)") {
    return false;
  }
  const slash = /\/\s*([0-9.]+)\s*\)$/.exec(value);
  if (slash) {
    return Number(slash[1]) > 0;
  }
  const rgba = /^rgba\([^,]+,[^,]+,[^,]+,\s*([0-9.]+)\s*\)$/.exec(value);
  if (rgba) {
    return Number(rgba[1]) > 0;
  }
  return true;
}

function hasVisibleBorder(style: CSSStyleDeclaration) {
  return (
    (Number.parseFloat(style.borderTopWidth) > 0 &&
      style.borderTopStyle !== "none" &&
      style.borderTopStyle !== "hidden" &&
      hasColor(style.borderTopColor)) ||
    (Number.parseFloat(style.borderRightWidth) > 0 &&
      style.borderRightStyle !== "none" &&
      style.borderRightStyle !== "hidden" &&
      hasColor(style.borderRightColor)) ||
    (Number.parseFloat(style.borderBottomWidth) > 0 &&
      style.borderBottomStyle !== "none" &&
      style.borderBottomStyle !== "hidden" &&
      hasColor(style.borderBottomColor)) ||
    (Number.parseFloat(style.borderLeftWidth) > 0 &&
      style.borderLeftStyle !== "none" &&
      style.borderLeftStyle !== "hidden" &&
      hasColor(style.borderLeftColor))
  );
}

function hasVisualPaint(element: Element, style: CSSStyleDeclaration) {
  if (PAINTED_TAGS.has(element.tagName.toUpperCase())) {
    return true;
  }
  if (hasColor(style.backgroundColor)) {
    return true;
  }
  if (style.backgroundImage && style.backgroundImage !== "none") {
    return true;
  }
  if (hasVisibleBorder(style)) {
    return true;
  }
  if (style.boxShadow && style.boxShadow !== "none") {
    return true;
  }
  if (
    style.outlineStyle !== "none" &&
    Number.parseFloat(style.outlineWidth) > 0 &&
    hasColor(style.outlineColor)
  ) {
    return true;
  }
  return false;
}

/**
 * The space the demo really takes on the stage, which is often much narrower
 * than its layout wrapper. Measured as the union of painted boxes and text
 * ranges, in unscaled stage coordinates, so empty transparent wrappers do not
 * skew sizing while absolutely-positioned layers that spill past the demo's
 * own box (a popover over a composer) still count.
 */
export function contentSize(stage: HTMLElement) {
  const rect = stage.getBoundingClientRect();
  const scale = stage.offsetWidth ? rect.width / stage.offsetWidth || 1 : 1;

  let x = Number.POSITIVE_INFINITY;
  let y = Number.POSITIVE_INFINITY;
  let right = Number.NEGATIVE_INFINITY;
  let bottom = Number.NEGATIVE_INFINITY;

  const include = (
    box: DOMRect,
    clipL: number,
    clipT: number,
    clipR: number,
    clipB: number,
  ) => {
    if (!box.width && !box.height) {
      return;
    }
    const left = Math.max(box.left, clipL);
    const top = Math.max(box.top, clipT);
    const r = Math.min(box.right, clipR);
    const b = Math.min(box.bottom, clipB);
    if (r <= left || b <= top) {
      return;
    }
    x = Math.min(x, (left - rect.left) / scale);
    y = Math.min(y, (top - rect.top) / scale);
    right = Math.max(right, (r - rect.left) / scale);
    bottom = Math.max(bottom, (b - rect.top) / scale);
  };

  let textRange: Range | undefined;
  const walk = (
    parent: Element,
    clipL: number,
    clipT: number,
    clipR: number,
    clipB: number,
    requireVisible: boolean,
  ) => {
    for (
      let element = parent.firstElementChild;
      element;
      element = element.nextElementSibling
    ) {
      if (element.classList.contains("sr-only")) {
        continue;
      }
      const style = getComputedStyle(element);
      // Fixed descendants (a toast viewport) size against the window, not the
      // stage, so their painted boxes say nothing about the demo's footprint.
      if (style.position === "fixed") {
        continue;
      }
      if (
        requireVisible &&
        (style.display === "none" ||
          style.visibility === "hidden" ||
          Number.parseFloat(style.opacity) === 0)
      ) {
        continue;
      }
      let nextL = clipL;
      let nextT = clipT;
      let nextR = clipR;
      let nextB = clipB;
      const clipsX = /(auto|scroll|hidden|clip)/.test(style.overflowX);
      const clipsY = /(auto|scroll|hidden|clip)/.test(style.overflowY);
      let ownRect: DOMRect | undefined;
      if (clipsX || clipsY) {
        ownRect = element.getBoundingClientRect();
        if (clipsX) {
          nextL = Math.max(nextL, ownRect.left);
          nextR = Math.min(nextR, ownRect.right);
        }
        if (clipsY) {
          nextT = Math.max(nextT, ownRect.top);
          nextB = Math.min(nextB, ownRect.bottom);
        }
        if (nextR <= nextL || nextB <= nextT) {
          continue;
        }
      }
      if (!requireVisible || hasVisualPaint(element, style)) {
        include(ownRect ?? element.getBoundingClientRect(), clipL, clipT, clipR, clipB);
        if (element.tagName.toUpperCase() === "SVG" && style.overflow !== "visible") {
          continue;
        }
      } else {
        // Bare text sitting inside an unstyled wrapper (e.g. a hint paragraph):
        // measure the text's own ink box, clipped by `element` itself (e.g. `truncate`).
        for (const node of element.childNodes) {
          if (node.nodeType === Node.TEXT_NODE && node.textContent?.trim()) {
            textRange ??= document.createRange();
            textRange.selectNodeContents(node);
            include(textRange.getBoundingClientRect(), nextL, nextT, nextR, nextB);
          }
        }
      }
      if (element.firstElementChild) {
        walk(element, nextL, nextT, nextR, nextB, requireVisible);
      }
    }
  };

  const inf = Number.POSITIVE_INFINITY;
  walk(stage, -inf, -inf, inf, inf, true);

  // Fallback when everything is momentarily opacity:0 (e.g. first frame of an entrance).
  if (!Number.isFinite(x)) {
    walk(stage, -inf, -inf, inf, inf, false);
  }

  if (!Number.isFinite(x)) {
    return {
      x: 0,
      y: 0,
      width: stage.offsetWidth || THUMBNAIL_STAGE,
      height: Math.max(stage.offsetHeight, 1),
    };
  }
  return {
    x,
    y,
    width: Math.max(right - x, 1),
    height: Math.max(bottom - y, 1),
  };
}
