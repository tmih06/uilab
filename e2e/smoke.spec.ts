import { test, expect } from "@playwright/test";
import {
  expectCleanBrowser,
  gotoComponent,
  mockExternalServices,
  watchBrowser,
} from "./helpers";

const migrated = [
  "progress-bar",
  "segmented-control",
  "choice-controls",
  "tab-panels",
  "disclosure",
  "range-slider",
  "tooltip-hint",
  "popover-panel",
  "modal-sheet",
  "action-menu",
  "select-field",
  "toast-stack",
  "clause-playbook",
  "tone-rewrite",
  "voice-session",
];

test.beforeEach(async ({ page }) => {
  await mockExternalServices(page);
});

test.describe("narrow screens", () => {
  for (const path of ["/", "/components"]) {
    test(`${path} does not scroll sideways at 360px`, async ({ page }) => {
      await page.setViewportSize({ width: 360, height: 800 });
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      const width = () => page.evaluate(() => document.documentElement.scrollWidth);
      await expect.poll(width).toBeLessThanOrEqual(360);
    });
  }
});

test.describe("migrated component smoke matrix", () => {
  for (const slug of migrated) {
    test(`${slug} renders and hydrates without browser errors`, async ({ page }) => {
      const watch = watchBrowser(page);
      await gotoComponent(page, slug);
      await expect(page.locator("main")).toBeVisible();
      await expect(page.locator("main button").first()).toBeVisible();
      expectCleanBrowser(watch);
    });
  }
});
