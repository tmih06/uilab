import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import {
  demoArea,
  expectCleanBrowser,
  gotoComponent,
  mockExternalServices,
  switchVariant,
  watchBrowser,
} from "./helpers";

function visibleChipOverlap(page: Page) {
  return page.evaluate(() => {
    const chips = [...document.querySelectorAll("[data-keystroke-capture] kbd")].map(
      (chip) => {
        const box = chip.getBoundingClientRect();
        const animated = chip.parentElement?.parentElement;
        return {
          box,
          opacity: animated ? Number(getComputedStyle(animated).opacity) : 1,
        };
      },
    );
    let worst = 0;
    for (let i = 0; i < chips.length; i += 1) {
      for (let j = i + 1; j < chips.length; j += 1) {
        const a = chips[i];
        const b = chips[j];
        if (a.opacity <= 0.1 || b.opacity <= 0.1) {
          continue;
        }
        const horizontal =
          Math.min(a.box.right, b.box.right) - Math.max(a.box.left, b.box.left);
        const vertical =
          Math.min(a.box.bottom, b.box.bottom) - Math.max(a.box.top, b.box.top);
        if (horizontal > 0 && vertical > 0) {
          worst = Math.max(worst, horizontal);
        }
      }
    }
    return worst;
  });
}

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

  await page.keyboard.press("h");
  await expect(pad.locator("kbd").last()).toHaveText("H");
  await expect(page.getByRole("button", { name: "Interact" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  expectCleanBrowser(watch);
});

test("rapid key eviction keeps visible chips separated", async ({ page }) => {
  const watch = watchBrowser(page);
  await gotoComponent(page, "keystroke-tracker");
  const pad = demoArea(page).locator("[data-keystroke-capture]").first();
  await pad.click();

  let worstOverlap = 0;
  for (const key of "abcdefghij") {
    await page.keyboard.press(key);
    for (let sample = 0; sample < 3; sample += 1) {
      worstOverlap = Math.max(worstOverlap, await visibleChipOverlap(page));
      await page.waitForTimeout(20);
    }
  }
  for (let sample = 0; sample < 14; sample += 1) {
    worstOverlap = Math.max(worstOverlap, await visibleChipOverlap(page));
    await page.waitForTimeout(25);
  }

  expect(worstOverlap).toBeLessThanOrEqual(1);
  await expect(pad.locator("kbd").last()).toHaveText("J");
  expectCleanBrowser(watch);
});

test("the skeleton variant announces loading without a capture pad", async ({ page }) => {
  const watch = watchBrowser(page);
  await gotoComponent(page, "keystroke-tracker");
  await switchVariant(page, "Skeleton");

  const demo = demoArea(page);
  const status = demo.getByRole("status");
  await expect(status).toHaveCount(1);
  await expect(status).toContainText("Loading keystroke tracker");
  await expect(demo.locator("[data-keystroke-capture]")).toHaveCount(0);
  await expect(demo.locator(".animate-pulse").first()).toBeVisible();
  expectCleanBrowser(watch);
});
