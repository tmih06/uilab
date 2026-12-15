import { describe, expect, it } from "vite-plus/test";
import {
  MAX_PADDING_PX,
  MAX_SIZE_PX,
  boxFromRects,
  clampPx,
  crumbPlacement,
  overrideClasses,
  paddingOverride,
  resizeOverride,
  snapPx,
} from "./inspect-box";

describe("boxFromRects", () => {
  it("positions relative to the panel and un-zooms the size", () => {
    const box = boxFromRects(
      { left: 300, top: 200, width: 400, height: 200 },
      { left: 100, top: 80, width: 1200, height: 600 },
      1.25,
    );
    expect(box).toEqual({
      x: 200,
      y: 120,
      w: 400,
      h: 200,
      cssWidth: 320,
      cssHeight: 160,
      zoom: 1.25,
    });
  });

  it("falls back to zoom 1 for a bogus zoom", () => {
    expect(
      boxFromRects(
        { left: 0, top: 0, width: 10, height: 10 },
        { left: 0, top: 0, width: 100, height: 100 },
        0,
      ).zoom,
    ).toBe(1);
  });
});

describe("clampPx", () => {
  it("clamps typed sizes into sane ranges", () => {
    expect(MAX_SIZE_PX).toBe(4000);
    expect(MAX_PADDING_PX).toBe(200);
    expect(clampPx(99_999, MAX_SIZE_PX)).toBe(4000);
    expect(clampPx(999, MAX_PADDING_PX)).toBe(200);
    expect(clampPx(-5, MAX_SIZE_PX)).toBe(0);
    expect(clampPx(12.6, MAX_PADDING_PX)).toBe(13);
    expect(clampPx(200, MAX_SIZE_PX)).toBe(200);
  });
});

describe("snapPx", () => {
  it("snaps to 4px by default and 1px when fine", () => {
    expect(snapPx(13, false)).toBe(12);
    expect(snapPx(14, false)).toBe(16);
    expect(snapPx(13.4, true)).toBe(13);
  });
});

describe("resizeOverride", () => {
  const start = { width: 320, height: 180, marginLeft: 8, marginTop: 4 };

  it("grows width from the east edge and height from the south edge", () => {
    expect(resizeOverride(start, "e", 41, 0, { fine: false, center: false })).toEqual({
      width: 360,
    });
    expect(resizeOverride(start, "s", 0, 19, { fine: false, center: false })).toEqual({
      height: 200,
    });
    expect(resizeOverride(start, "se", 21, -9, { fine: true, center: false })).toEqual({
      width: 341,
      height: 171,
    });
  });

  it("west and north edges grow by the opposite delta", () => {
    expect(resizeOverride(start, "w", -28, 0, { fine: false, center: false })).toEqual({
      width: 348,
    });
    expect(resizeOverride(start, "n", 0, 12, { fine: false, center: false })).toEqual({
      height: 168,
    });
  });

  it("centre resizing doubles the delta and compensates the margin", () => {
    expect(resizeOverride(start, "e", 20, 0, { fine: false, center: true })).toEqual({
      width: 360,
      marginLeft: -12,
    });
    expect(resizeOverride(start, "n", 0, -6, { fine: false, center: true })).toEqual({
      height: 192,
      marginTop: -2,
    });
  });

  it("never goes negative", () => {
    expect(resizeOverride(start, "e", -9999, 0, { fine: false, center: false })).toEqual({
      width: 0,
    });
  });
});

describe("crumbPlacement", () => {
  const base = { boxY: 200, boxH: 40, panelHeight: 400 };

  it("keeps chips above and the pill below when both sides are free", () => {
    expect(crumbPlacement({ ...base, aboveFree: true, belowFree: true })).toEqual({
      crumbTop: 174,
      pillTop: 246,
      fixedTop: false,
    });
  });

  it("stacks the pill above the chips when below would clip the stage", () => {
    expect(
      crumbPlacement({ ...base, panelHeight: 260, aboveFree: true, belowFree: true }),
    ).toEqual({
      crumbTop: 174,
      pillTop: 148,
      fixedTop: false,
    });
  });

  it("flips chips below a covered top side, pill stacked under them", () => {
    expect(crumbPlacement({ ...base, aboveFree: false, belowFree: true })).toEqual({
      crumbTop: 246,
      pillTop: 272,
      fixedTop: false,
    });
  });

  it("puts the pill above when chips below leave it no room", () => {
    expect(
      crumbPlacement({ ...base, panelHeight: 280, aboveFree: false, belowFree: true }),
    ).toEqual({ crumbTop: 246, pillTop: 174, fixedTop: false });
  });

  it("stacks the pill above the chips when below is covered", () => {
    expect(crumbPlacement({ ...base, aboveFree: true, belowFree: false })).toEqual({
      crumbTop: 174,
      pillTop: 148,
      fixedTop: false,
    });
  });

  it("parks chips under the ruler when both sides are covered", () => {
    expect(crumbPlacement({ ...base, aboveFree: false, belowFree: false })).toEqual({
      crumbTop: 24,
      pillTop: 174,
      fixedTop: true,
    });
    // Near the top the pill would hit the parked chips, so it stays below.
    expect(
      crumbPlacement({ ...base, boxY: 60, aboveFree: false, belowFree: false }),
    ).toEqual({ crumbTop: 24, pillTop: 106, fixedTop: true });
  });
});

describe("paddingOverride", () => {
  it("adjusts one side with snapping and clamps at zero", () => {
    expect(paddingOverride(16, "top", 6, false)).toEqual({ paddingTop: 24 });
    expect(paddingOverride(16, "left", -3, true)).toEqual({ paddingLeft: 13 });
    expect(paddingOverride(4, "bottom", -50, false)).toEqual({ paddingBottom: 0 });
  });
});

describe("overrideClasses", () => {
  it("maps size and uniform padding to arbitrary classes", () => {
    expect(
      overrideClasses({
        width: 320,
        height: 180,
        paddingTop: 16,
        paddingRight: 16,
        paddingBottom: 16,
        paddingLeft: 16,
      }),
    ).toEqual(["w-[320px]!", "h-[180px]!", "p-[16px]!"]);
  });

  it("pairs equal paddings and falls back to sides", () => {
    expect(
      overrideClasses({
        paddingTop: 8,
        paddingBottom: 8,
        paddingLeft: 24,
        paddingRight: 24,
      }),
    ).toEqual(["px-[24px]!", "py-[8px]!"]);
    expect(overrideClasses({ paddingTop: 4, paddingLeft: 12 })).toEqual([
      "pt-[4px]!",
      "pl-[12px]!",
    ]);
  });

  it("includes centre-resize margins", () => {
    expect(overrideClasses({ width: 360, marginLeft: -12 })).toEqual([
      "w-[360px]!",
      "ml-[-12px]!",
    ]);
    expect(overrideClasses({})).toEqual([]);
  });
});
