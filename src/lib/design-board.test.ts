import { describe, expect, test } from "vite-plus/test";
import { snapBoardRect } from "@registry/design-board/design-board";

describe("snapBoardRect", () => {
  test("snaps edges and centers independently with guides", () => {
    const result = snapBoardRect({ x: 103, y: 49, width: 200 }, [
      { x: 100, y: 50, width: 300 },
    ]);

    expect(result.rect).toEqual({ x: 100, y: 50, width: 200 });
    expect(result.xGuide).toBe(100);
    expect(result.yGuide).toBe(50);
  });

  test("leaves distant frames untouched", () => {
    const moving = { x: 20, y: 20, width: 100 };
    expect(snapBoardRect(moving, [{ x: 300, y: 300, width: 100 }])).toEqual({
      rect: moving,
      xGuide: undefined,
      yGuide: undefined,
    });
  });
});
