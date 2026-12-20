import { describe, expect, test } from "vite-plus/test";
import { fitCardScale, fitStageScale } from "./thumbnail-fit";

describe("fitCardScale", () => {
  test("fits both width and height so tall demos are never cut off", () => {
    // 240x582 sidebar inside a 292x171 padded card frame
    const scale = fitCardScale(240, 582, 292, 171);
    expect(scale * 240).toBeLessThanOrEqual(292 + 0.01);
    expect(scale * 582).toBeLessThanOrEqual(171 + 0.01);
    expect(scale * 582).toBeCloseTo(171, 1);
  });

  test("scales tiny triggers up without bloating medium components", () => {
    const tiny = fitCardScale(83, 32, 292, 171);
    expect(tiny).toBeGreaterThan(1.4);
    expect(tiny).toBeLessThanOrEqual(1.65);

    const medium = fitCardScale(197, 108, 292, 171);
    expect(medium).toBeGreaterThanOrEqual(1);
    expect(medium).toBeLessThan(1.2);
  });
});

describe("fitStageScale", () => {
  test("keeps small demos at native size so interactions do not resize them", () => {
    expect(fitStageScale(83, 32, 778, 496)).toBe(1);
    expect(fitStageScale(149, 32, 778, 496)).toBe(1);
  });

  test("shrinks oversized demos so both axes stay inside the stage", () => {
    const tall = fitStageScale(768, 832, 778, 600);
    expect(tall).toBeLessThan(1);
    expect(tall * 768).toBeLessThanOrEqual(778 + 0.01);
    expect(tall * 832).toBeCloseTo(600, 1);
  });

  test("keeps well-sized demos at native 1x scale", () => {
    expect(fitStageScale(672, 461, 778, 496)).toBe(1);
  });
});
