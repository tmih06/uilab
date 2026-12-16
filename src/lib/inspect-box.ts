/**
 * Pure maths for the playground's inspect & resize overlay: snapping,
 * edge/padding drags and the override-to-class mapping. DOM measuring
 * lives in inspect-overlay.tsx; everything here is unit-tested geometry.
 */

export type ShadowPreset = "none" | "sm" | "md" | "lg";

export type BoxOverride = {
  width?: number;
  height?: number;
  paddingTop?: number;
  paddingRight?: number;
  paddingBottom?: number;
  paddingLeft?: number;
  marginLeft?: number;
  marginTop?: number;
  borderRadius?: number;
  opacity?: number;
  gap?: number;
  backgroundColor?: string;
  color?: string;
  fontSize?: number;
  fontWeight?: number;
  borderWidth?: number;
  borderColor?: string;
  shadow?: ShadowPreset;
  hidden?: boolean;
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
export const MAX_RADIUS_PX = 64;
export const MAX_GAP_PX = 96;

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

/** Ruler thickness on both stage edges (visual px). */
export const RULER_PX = 24;
/** Clearance kept between the rulers and anything parked near them. */
export const RULER_CLEARANCE = 8;
/** Gap between the box and a chip row placed next to it. */
export const CHIP_GAP = 10;
/** Height of one chip/pill row, so stacked rows never crowd each other. */
export const CHIP_ROW_PX = 24;
/** Distance between two stacked rows (row height + gap). */
export const CHIP_STACK = CHIP_ROW_PX + CHIP_GAP;

export type CrumbPlacement = {
  mode: "above" | "below" | "hud";
  crumbTop: number;
  pillTop: number;
  /** Top of the unified HUD bar; only set in hud mode. */
  hudTop: number | null;
  /** True when the unified HUD bar is parked clear of the box entirely. */
  fixedTop: boolean;
};

/**
 * Where the breadcrumb bar and the size pill go around the margin box.
 * Inline placements keep 10px clear of the box and never sit on a side
 * covered by neighbouring content: the pill only ever uses a free side,
 * stacked clear of the chips. When neither side gives the pill a clean
 * home (or the box hugs the ruler), both readouts park in one unified
 * HUD bar, clear of the rulers, instead of straddling a nearby label.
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
  const minTop = RULER_PX + RULER_CLEARANCE;
  const aboveTop = boxY - CHIP_GAP - CHIP_ROW_PX;
  const belowTop = boxY + boxH + CHIP_GAP;
  const fits = (top: number) => top + CHIP_ROW_PX <= panelHeight - RULER_CLEARANCE;
  const hud = (): CrumbPlacement => {
    // A box right under the ruler would collide with a top-parked HUD;
    // park at the foot of the stage instead when there is room below it.
    const preferLow = boxY < 96 && panelHeight - (boxY + boxH) > 80;
    const hudTop = Math.min(
      Math.max(minTop, panelHeight - RULER_CLEARANCE - CHIP_ROW_PX),
      preferLow ? panelHeight - RULER_CLEARANCE - CHIP_ROW_PX : minTop,
    );
    return { mode: "hud", crumbTop: hudTop, pillTop: hudTop, hudTop, fixedTop: true };
  };
  if (aboveFree && aboveTop >= minTop) {
    if (belowFree && fits(belowTop)) {
      return {
        mode: "above",
        crumbTop: aboveTop,
        pillTop: belowTop,
        hudTop: null,
        fixedTop: false,
      };
    }
    const stacked = aboveTop - CHIP_STACK;
    if (stacked >= minTop) {
      return {
        mode: "above",
        crumbTop: aboveTop,
        pillTop: stacked,
        hudTop: null,
        fixedTop: false,
      };
    }
    return hud();
  }
  if (belowFree && fits(belowTop)) {
    const stacked = belowTop + CHIP_STACK;
    if (fits(stacked)) {
      return {
        mode: "below",
        crumbTop: belowTop,
        pillTop: stacked,
        hudTop: null,
        fixedTop: false,
      };
    }
    return hud();
  }
  return hud();
}

/**
 * Whether a padding/margin band label may be drawn inside its band.
 * Compact elements (a 81x32 button, a 36px-tall input) have no content
 * box to spare: the label would sit on the element's own text. Bands
 * also need real thickness on screen, or the chip spills onto content.
 * The band shading and the drag zones stay either way; only the text
 * chip is suppressed, and the Size tab always shows the numbers.
 */
export function bandLabelVisible({
  thicknessVisual,
  contentW,
  contentH,
}: {
  thicknessVisual: number;
  contentW: number;
  contentH: number;
}): boolean {
  return thicknessVisual >= 12 && contentW >= 144 && contentH >= 48;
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
  if (override.borderRadius !== undefined) {
    classes.push(
      override.borderRadius >= 9999
        ? "rounded-full!"
        : `rounded-[${override.borderRadius}px]!`,
    );
  }
  if (override.opacity !== undefined) {
    classes.push(`opacity-[${override.opacity}%]!`);
  }
  if (override.gap !== undefined) {
    classes.push(`gap-[${override.gap}px]!`);
  }
  if (override.backgroundColor) {
    classes.push(`bg-[${override.backgroundColor.replaceAll(/\s+/g, "_")}]!`);
  }
  if (override.color) {
    classes.push(`text-[${override.color.replaceAll(/\s+/g, "_")}]!`);
  }
  if (override.fontSize !== undefined) {
    classes.push(`text-[${override.fontSize}px]!`);
  }
  if (override.fontWeight !== undefined) {
    const weightClass =
      override.fontWeight === 400
        ? "font-normal!"
        : override.fontWeight === 500
          ? "font-medium!"
          : override.fontWeight === 600
            ? "font-semibold!"
            : override.fontWeight === 700
              ? "font-bold!"
              : `font-[${override.fontWeight}]!`;
    classes.push(weightClass);
  }
  if (override.borderWidth !== undefined) {
    classes.push(`border-[${override.borderWidth}px]!`);
  }
  if (override.borderColor) {
    classes.push(`border-[${override.borderColor.replaceAll(/\s+/g, "_")}]!`);
  }
  if (override.shadow) {
    classes.push(`shadow-${override.shadow}!`);
  }
  if (override.hidden) {
    classes.push("hidden!");
  }
  return classes;
}
