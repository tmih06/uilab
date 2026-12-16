/** Shared types and presets for the OpenPencil-style component canvas workbench. */

export type CanvasTool = "interact" | "select" | "hand";

export type CanvasSurface = "dots" | "grid" | "blank" | "checker";

export type FramePresetId = "auto" | "mobile" | "tablet" | "desktop" | "full";

export type FramePreset = {
  id: FramePresetId;
  label: string;
  short: string;
  /** Fixed CSS width in px, or null for automatic/full sizing. */
  width: number | null;
};

export const FRAME_PRESETS: ReadonlyArray<FramePreset> = [
  { id: "auto", label: "Auto fit", short: "Auto", width: null },
  { id: "mobile", label: "Mobile · 360px", short: "360", width: 360 },
  { id: "tablet", label: "Compact · 640px", short: "640", width: 640 },
  { id: "desktop", label: "Desktop · 960px", short: "960", width: 960 },
  { id: "full", label: "Full width", short: "Full", width: null },
];

export const CANVAS_SURFACES: ReadonlyArray<{ id: CanvasSurface; label: string }> = [
  { id: "dots", label: "Dot grid" },
  { id: "grid", label: "Line grid" },
  { id: "blank", label: "Solid" },
  { id: "checker", label: "Checkerboard" },
];

export const ZOOM_MIN = 0.25;
export const ZOOM_MAX = 3;
export const ZOOM_PRESETS = [0.5, 0.75, 1, 1.5, 2] as const;

export function clampZoom(value: number): number {
  return Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, Math.round(value * 100) / 100));
}

export function isFramePresetId(value: string): value is FramePresetId {
  return FRAME_PRESETS.some((preset) => preset.id === value);
}

export function isCanvasSurface(value: string): value is CanvasSurface {
  return CANVAS_SURFACES.some((item) => item.id === value);
}

const isElementTarget = (target: EventTarget): target is Element => "closest" in target;

/** Narrow an EventTarget to Element without `instanceof` or unsafe casts. */
export function asElement(target: EventTarget | null): Element | null {
  return target && isElementTarget(target) ? target : null;
}
