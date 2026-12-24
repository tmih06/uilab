import { test, expect } from "@playwright/test";
import { gotoPage, mockExternalServices } from "./helpers";

test.beforeEach(async ({ page }) => {
  await mockExternalServices(page);
});

test.describe("narrow screens", () => {
  for (const path of [
    "/",
    "/components",
    "/components/agent-avatar",
    "/components/keystroke-tracker",
  ]) {
    test(`${path} does not scroll sideways at 360px`, async ({ page }) => {
      await page.setViewportSize({ width: 360, height: 800 });
      await gotoPage(page, path);
      await page.waitForLoadState("networkidle");
      const width = () => page.evaluate(() => document.documentElement.scrollWidth);
      await expect.poll(width).toBeLessThanOrEqual(360);
    });
  }
});
