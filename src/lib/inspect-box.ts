/**
 * Pure maths for the playground's inspect & resize overlay: snapping,
 * edge/padding drags and the override-to-class mapping. DOM measuring
 * lives in inspect-overlay.tsx; everything here is unit-tested geometry.
 */

export type BoxOverride = {
  width?: number;
  height?: number;
  paddingTop?: number;
  paddingRight?: number;
  paddingBottom?: number;
  paddingLeft?: number;
  marginLeft?: number;
  marginTop?: number;
};

export type Edge = "e" | "w" | "n" | "s" | "ne" | "nw" | "se" | "sw";
export type PaddingSide = "top" | "right" | "bottom" | "left";

export type RectLike = { left: number; top: number; width: number; height: number };

export type MeasuredBox = {
  /** Border-box position/size relative to the stage panel, visual px. */
  x: number;
  y: number;
  w: number;
  h: number;
  /** Border-box size in real CSS px (visual divided by the stage zoom). */
  cssWidth: number;
  cssHeight: number;
  zoom: number;
};

/** Element bounds relative to the stage panel, with zoom-corrected size. */
export function boxFromRects(
  elRect: RectLike,
  panelRect: RectLike,
  zoom: number,
): MeasuredBox {
  const z = zoom > 0 ? zoom : 1;
  return {
    x: elRect.left - panelRect.left,
    y: elRect.top - panelRect.top,
    w: elRect.width,
    h: elRect.height,
    cssWidth: elRect.width / z,
    cssHeight: elRect.height / z,
    zoom: z,
  };
}

/** Sane bounds for typed sizes in the Size tab. */
export const MAX_SIZE_PX = 4000;
export const MAX_PADDING_PX = 200;

/** Clamp a typed size into [0, max], rounded to whole px. */
export function clampPx(value: number, max: number): number {
  return Math.min(max, Math.max(0, Math.round(value)));
}

/** Default snap is 4px; Shift (fine) is 1px. */
export function snapPx(value: number, fine: boolean): number {
  return fine ? Math.round(value) : Math.round(value / 4) * 4;
}

export type DragStart = {
  width: number;
  height: number;
  marginLeft: number;
  marginTop: number;
};

/**
 * New size (and, for centre resizing, margins) after dragging an edge by
 * (dx, dy) CSS px. Left/top edges grow the box by the opposite delta.
 */
export function resizeOverride(
  start: DragStart,
  edge: Edge,
  dx: number,
  dy: number,
  opts: { fine: boolean; center: boolean },
): BoxOverride {
  const has = (part: string) => edge.includes(part);
  const dwRaw = has("e") ? dx : has("w") ? -dx : 0;
  const dhRaw = has("s") ? dy : has("n") ? -dy : 0;
  const out: BoxOverride = {};
  if (has("e") || has("w")) {
    const total = opts.center ? dwRaw * 2 : dwRaw;
    out.width = Math.max(0, snapPx(start.width + total, opts.fine));
    if (opts.center) {
      // Hold the centre: shift by half the snapped size change.
      out.marginLeft = start.marginLeft - (out.width - start.width) / 2;
    }
  }
  if (has("s") || has("n")) {
    const total = opts.center ? dhRaw * 2 : dhRaw;
    out.height = Math.max(0, snapPx(start.height + total, opts.fine));
    if (opts.center) {
      out.marginTop = start.marginTop - (out.height - start.height) / 2;
    }
  }
  return out;
}

/** New padding for one side after dragging its band by delta CSS px. */
export function paddingOverride(
  start: number,
  side: PaddingSide,
  delta: number,
  fine: boolean,
): BoxOverride {
  const value = Math.max(0, snapPx(start + delta, fine));
  switch (side) {
    case "top":
      return { paddingTop: value };
    case "right":
      return { paddingRight: value };
    case "bottom":
      return { paddingBottom: value };
    case "left":
      return { paddingLeft: value };
  }
}

export type CrumbPlacement = { crumbTop: number; pillTop: number; fixedTop: boolean };

/**
 * Where the breadcrumb chips and the size pill go around the margin box.
 * Chips prefer the free side (above, else below with the pill stacked
 * under them); when both sides are covered by neighbouring content the
 * chips park under the ruler instead of covering a label or helper text.
 * The pill stacks on the opposite free spot so the two never overlap.
 */
export function crumbPlacement({
  boxY,
  boxH,
  panelHeight,
  aboveFree,
  belowFree,
}: {
  boxY: number;
  boxH: number;
  panelHeight: number;
  aboveFree: boolean;
  belowFree: boolean;
}): CrumbPlacement {
  const aboveTop = Math.max(24, boxY - 26);
  const belowTop = boxY + boxH + 6;
  const fits = (top: number) => top + 20 <= panelHeight;
  if (aboveFree) {
    return {
      crumbTop: aboveTop,
      // Below only when free and fits; otherwise stack above the chips.
      pillTop: belowFree && fits(belowTop) ? belowTop : Math.max(24, aboveTop - 26),
      fixedTop: false,
    };
  }
  if (belowFree && fits(belowTop)) {
    const stacked = belowTop + 26;
    return {
      crumbTop: belowTop,
      pillTop: fits(stacked) ? stacked : aboveTop,
      fixedTop: false,
    };
  }
  // Both sides covered: chips park under the ruler (top-left), and the
  // pill takes the row above the box unless that would hit the chips.
  return {
    crumbTop: 24,
    pillTop: aboveTop >= 50 ? aboveTop : fits(belowTop) ? belowTop : aboveTop,
    fixedTop: true,
  };
}

/**
 * Tailwind arbitrary classes reproducing an override, for the Usage tab.
 * The trailing `!` (Tailwind 4 important modifier) is load-bearing:
 * without it a tweak like `w-[200px]` loses to a `w-full` already on
 * the element, because built CSS orders `w-full` after arbitrary widths.
 */
export function overrideClasses(override: BoxOverride): Array<string> {
  const classes: Array<string> = [];
  if (override.width !== undefined) {
    classes.push(`w-[${override.width}px]!`);
  }
  if (override.height !== undefined) {
    classes.push(`h-[${override.height}px]!`);
  }
  const { paddingTop: t, paddingRight: r, paddingBottom: b, paddingLeft: l } = override;
  if (t !== undefined && r !== undefined && b !== undefined && l !== undefined) {
    if (t === r && r === b && b === l) {
      classes.push(`p-[${t}px]!`);
    } else if (t === b && r === l) {
      classes.push(`px-[${r}px]!`, `py-[${t}px]!`);
    } else {
      classes.push(`pt-[${t}px]!`, `pr-[${r}px]!`, `pb-[${b}px]!`, `pl-[${l}px]!`);
    }
  } else {
    if (t !== undefined) {
      classes.push(`pt-[${t}px]!`);
    }
    if (r !== undefined) {
      classes.push(`pr-[${r}px]!`);
    }
    if (b !== undefined) {
      classes.push(`pb-[${b}px]!`);
    }
    if (l !== undefined) {
      classes.push(`pl-[${l}px]!`);
    }
  }
  if (override.marginLeft !== undefined) {
    classes.push(`ml-[${override.marginLeft}px]!`);
  }
  if (override.marginTop !== undefined) {
    classes.push(`mt-[${override.marginTop}px]!`);
  }
  return classes;
}
