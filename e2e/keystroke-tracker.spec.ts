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
    const chips = [...document.querySelectorAll("[data-keystroke-overlay] kbd")].map(
      (chip) => {
        const box = chip.getBoundingClientRect();
        const animated = chip.closest("[data-keystroke-chip]");
        return {
          box,
          exiting: animated ? getComputedStyle(animated).position === "absolute" : false,
          opacity: animated ? Number(getComputedStyle(animated).opacity) : 1,
        };
      },
    );
    let worst = 0;
    for (let i = 0; i < chips.length; i += 1) {
      for (let j = i + 1; j < chips.length; j += 1) {
        const a = chips[i];
        const b = chips[j];
        if (a.exiting || b.exiting || a.opacity <= 0.1 || b.opacity <= 0.1) {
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

test("tracks window keyboard input as a transparent key-only overlay", async ({
  page,
}) => {
  const watch = watchBrowser(page);
  await gotoComponent(page, "keystroke-tracker");
  const demo = demoArea(page);
  const overlay = demo.locator("[data-keystroke-overlay]").first();

  await expect(overlay).toBeVisible();
  await expect(overlay.locator("kbd")).toHaveCount(3);
  await expect(overlay).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  await expect(overlay).toHaveCSS("box-shadow", "none");
  await expect(demo.getByText("Keystrokes", { exact: true })).toHaveCount(0);
  await expect(demo.getByRole("button", { name: "Clear" })).toHaveCount(0);

  await page.keyboard.press("a");
  await expect(overlay.locator("kbd").last()).toHaveText("A");
  await page.keyboard.press("h");
  await expect(overlay.locator("kbd").last()).toHaveText("H");
  await expect(page.getByRole("button", { name: "Interact" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.keyboard.press("Shift+A");
  await expect(overlay.locator("kbd").filter({ hasText: "Shift" }).first()).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(overlay.locator("kbd").last()).toHaveText("↵");

  expectCleanBrowser(watch);
});

test("rapid key eviction keeps visible chips separated", async ({ page }) => {
  const watch = watchBrowser(page);
  await gotoComponent(page, "keystroke-tracker");
  const overlay = demoArea(page).locator("[data-keystroke-overlay]").first();

  let worstOverlap = 0;
  let maxChipCount = 0;
  for (const key of "abcdefgxyz") {
    await page.keyboard.press(key);
    for (let sample = 0; sample < 3; sample += 1) {
      worstOverlap = Math.max(worstOverlap, await visibleChipOverlap(page));
      maxChipCount = Math.max(
        maxChipCount,
        await overlay.locator("[data-keystroke-chip]").count(),
      );
      await page.waitForTimeout(20);
    }
  }
  for (let sample = 0; sample < 14; sample += 1) {
    worstOverlap = Math.max(worstOverlap, await visibleChipOverlap(page));
    await page.waitForTimeout(25);
  }

  expect(worstOverlap).toBeLessThanOrEqual(1);
  expect(maxChipCount).toBeLessThanOrEqual(6);
  await expect(overlay.locator("kbd").last()).toHaveText("Z");
  await expect(overlay.locator("[data-exiting-key]")).toHaveCount(0);
  expectCleanBrowser(watch);
});

test("the oldest key exits while entering keys bounce", async ({ page }) => {
  const watch = watchBrowser(page);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await gotoComponent(page, "keystroke-tracker");
  const overlay = demoArea(page).locator("[data-keystroke-overlay]").first();
  const chips = overlay.locator("[data-keystroke-chip]");

  const maxEnterScale = await page.evaluate(async () => {
    const started = performance.now();
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "1", bubbles: true }));
    return await new Promise<number>((resolve) => {
      let max = 0;
      const sample = () => {
        const chip = [
          ...document.querySelectorAll(
            '[data-testid="component-demo"] [data-keystroke-chip]',
          ),
        ].at(-1);
        const transform = chip ? getComputedStyle(chip).transform : "";
        const matrix = transform.match(/^matrix\(([^,]+)/);
        if (matrix) {
          max = Math.max(max, Number(matrix[1]));
        }
        if (performance.now() - started < 320) {
          requestAnimationFrame(sample);
        } else {
          resolve(max);
        }
      };
      requestAnimationFrame(sample);
    });
  });
  expect(maxEnterScale).toBeGreaterThan(1.01);

  await page.keyboard.press("2");
  await expect(chips).toHaveCount(4);

  const exitProbe = await page.evaluate(async () => {
    const started = performance.now();
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "3", bubbles: true }));
    return await new Promise<{
      sawRetainedOldest: boolean;
      oldestWasExiting: boolean;
      oldestOpacities: Array<number>;
    }>((resolve) => {
      let sawRetainedOldest = false;
      let oldestWasExiting = false;
      const oldestOpacities: Array<number> = [];
      const sample = () => {
        const nodes = [
          ...document.querySelectorAll(
            '[data-testid="component-demo"] [data-keystroke-chip]',
          ),
        ];
        const oldest = nodes.find((node) => node.textContent?.includes("Ctrl"));
        if (nodes.length > 4 && oldest) {
          sawRetainedOldest = true;
          oldestWasExiting ||= oldest.hasAttribute("data-exiting-key");
          oldestOpacities.push(Number(getComputedStyle(oldest).opacity));
        }
        if (performance.now() - started < 300) {
          requestAnimationFrame(sample);
        } else {
          resolve({ sawRetainedOldest, oldestWasExiting, oldestOpacities });
        }
      };
      requestAnimationFrame(sample);
    });
  });

  expect(exitProbe.sawRetainedOldest).toBe(true);
  expect(exitProbe.oldestWasExiting).toBe(true);
  expect(exitProbe.oldestOpacities.some((opacity) => opacity < 1)).toBe(true);
  await expect(chips).toHaveCount(4);
  await expect(chips.first()).not.toContainText("Ctrl");
  expectCleanBrowser(watch);
});

test("a same-frame key burst keeps every key in order", async ({ page }) => {
  const watch = watchBrowser(page);
  await gotoComponent(page, "keystroke-tracker");
  const overlay = demoArea(page).locator("[data-keystroke-overlay]").first();

  await page.evaluate(() => {
    for (const key of ["w", "x", "y", "z"]) {
      window.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));
    }
  });

  await expect(overlay.locator("kbd")).toHaveText(["W", "X", "Y", "Z"]);
  expectCleanBrowser(watch);
});

test("the position control pins the overlay to the viewport", async ({ page }) => {
  const watch = watchBrowser(page);
  await gotoComponent(page, "keystroke-tracker");

  await page.getByRole("combobox").click();
  await page.getByRole("option", { name: "Bottom-end" }).click();

  const overlay = demoArea(page).locator("[data-keystroke-overlay]").first();
  await expect(overlay).toHaveAttribute("data-position", "bottom-end");
  await expect(overlay).toHaveCSS("position", "fixed");
  await expect(overlay).toHaveCSS("bottom", "16px");
  expectCleanBrowser(watch);
});

test("the skeleton variant preserves the transparent overlay shape", async ({ page }) => {
  const watch = watchBrowser(page);
  await gotoComponent(page, "keystroke-tracker");
  await switchVariant(page, "Skeleton");

  const demo = demoArea(page);
  const overlay = demo.locator("[data-keystroke-overlay]").first();
  const status = demo.getByRole("status");
  await expect(status).toHaveCount(1);
  await expect(status).toContainText("Loading keystroke tracker");
  await expect(overlay).toHaveCount(1);
  await expect(overlay).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  await expect(demo.locator("[data-keystroke-capture]")).toHaveCount(0);
  await expect(overlay).toHaveCSS("filter", "grayscale(1)");
  expectCleanBrowser(watch);
});
