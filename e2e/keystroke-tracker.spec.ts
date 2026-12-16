import { expect, test } from "@playwright/test";
import {
  demoArea,
  expectCleanBrowser,
  gotoComponent,
  mockExternalServices,
  watchBrowser,
} from "./helpers";

test.beforeEach(async ({ page }) => {
  await mockExternalServices(page);
});

test("tracks keyboard input and exposes a visible keyboard focus ring", async ({
  page,
}) => {
  const watch = watchBrowser(page);
  await gotoComponent(page, "keystroke-tracker");
  const pad = demoArea(page).locator("[data-keystroke-capture]").first();

  for (
    let i = 0;
    i < 100 && !(await pad.evaluate((el) => document.activeElement === el));
    i++
  ) {
    await page.keyboard.press("Tab");
  }
  await expect(pad).toBeFocused();
  await expect(pad).toHaveCSS("outline-style", "solid");

  await page.keyboard.press("a");
  await page.keyboard.press("Shift+A");
  await page.keyboard.press("Enter");
  await expect(pad.locator("kbd").first()).toHaveText("A");
  await expect(pad.locator("kbd").nth(1)).toHaveText("Shift");
  await expect(pad.locator("kbd").nth(2)).toHaveText("Shift");
  await expect(pad.locator("kbd").nth(3)).toHaveText("A");
  await expect(pad.locator("kbd").nth(4)).toHaveText("↵");
  expectCleanBrowser(watch);
});
