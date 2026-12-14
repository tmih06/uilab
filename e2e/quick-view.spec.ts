import { test, expect } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import {
  demoArea,
  expectCleanBrowser,
  gotoPage,
  mockExternalServices,
  switchVariant,
  watchBrowser,
} from "./helpers";

test.beforeEach(async ({ page }) => {
  await mockExternalServices(page);
});

const card = (page: Page, slug: string) =>
  page.locator(`#content ul.grid > li > a[href="/components/${slug}"]`);

async function openPreview(page: Page, slug: string) {
  await card(page, slug).click();
  const dialog = page.getByRole("dialog").first();
  await expect(dialog).toBeVisible();
  return dialog;
}

test("a card opens a preview that can be tweaked and closed", async ({ page }) => {
  const watch = watchBrowser(page);
  await gotoPage(page, "/", { waitUntil: "domcontentloaded" });

  const dialog = await openPreview(page, "action-menu");
  await expect(page).toHaveURL(/\/$/);
  await dialog.getByRole("radio", { name: "Context" }).click();
  await expect(dialog.getByRole("radio", { name: "Context" })).toBeChecked();
  await dialog.getByRole("radio", { name: "phone" }).click();
  await expect(dialog.getByRole("radio", { name: "he" })).toHaveCount(0);

  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(card(page, "action-menu")).toBeVisible();
  await expect(card(page, "action-menu")).toBeFocused();

  // A second preview, closed with its button.
  const again = await openPreview(page, "progress-bar");
  await again.getByRole("button", { name: "Close preview" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(card(page, "progress-bar")).toBeVisible();
  expectCleanBrowser(watch);
});

test("popups inside a demo open without closing the preview", async ({ page }) => {
  const watch = watchBrowser(page);
  await gotoPage(page, "/", { waitUntil: "domcontentloaded" });
  const dialog = await openPreview(page, "action-menu");

  await demoArea(page).getByRole("button").first().click();
  const menu = page.getByRole("menu");
  await expect(menu).toBeVisible();
  await menu.getByRole("menuitem").first().hover();
  await page.keyboard.press("Escape");
  await expect(menu).toHaveCount(0);
  await expect(dialog).toBeVisible();
  expectCleanBrowser(watch);
});

test("the preview links to the full page", async ({ page }) => {
  await gotoPage(page, "/components", { waitUntil: "domcontentloaded" });
  const dialog = await openPreview(page, "progress-bar");
  await dialog.getByRole("link", { name: "Open full page" }).click();
  await expect(page).toHaveURL(/\/components\/progress-bar$/);
});

const isCut = (locator: Locator) =>
  locator.evaluate((el) => el.scrollHeight > el.clientHeight);

test("the preview shows the whole description", async ({ page }) => {
  await gotoPage(page, "/", { waitUntil: "domcontentloaded" });
  const description = card(page, "progress-bar").locator('[data-flight="description"]');
  expect(await isCut(description)).toBe(true);
  const dialog = await openPreview(page, "progress-bar");
  expect(await isCut(dialog.locator('[data-flight="description"]'))).toBe(false);
});

for (const [width, height] of [
  [1280, 720],
  [390, 667],
]) {
  test(`a tall demo is shown whole, without scrolling, at ${width}x${height}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await gotoPage(page, "/", { waitUntil: "domcontentloaded" });
    const dialog = await openPreview(page, "inbox-cleanup");
    await expect(demoArea(page).locator(":scope > *").first()).toBeVisible();
    const fits = () =>
      page.evaluate(() => {
        const panel = document.querySelector('[role="dialog"] > div');
        const stage = panel?.querySelector('[data-flight="media"]');
        const demo = panel?.querySelector('[data-testid="component-demo"] > *');
        if (!panel || !stage || !demo) {
          return "missing";
        }
        const box = panel.getBoundingClientRect();
        const outer = stage.getBoundingClientRect();
        const inner = demo.getBoundingClientRect();
        const whole =
          panel.scrollHeight <= panel.clientHeight &&
          box.top >= 0 &&
          box.bottom <= window.innerHeight &&
          inner.top >= outer.top - 1 &&
          inner.bottom <= outer.bottom + 1;
        return whole ? "whole" : "cut off";
      });
    await expect.poll(fits).toBe("whole");
    await expect(dialog.getByRole("button", { name: "Close preview" })).toBeInViewport();
    await expect(dialog.getByRole("radio", { name: "Phone" })).toBeInViewport();
  });
}

test("details sit beside the demo on desktop and below it when narrow", async ({
  page,
}) => {
  const places = async (width: number, slug: string) => {
    await page.setViewportSize({ width, height: 900 });
    await gotoPage(page, "/", { waitUntil: "domcontentloaded" });
    const dialog = await openPreview(page, slug);
    const stage = await dialog.locator('[data-flight="media"]').boundingBox();
    const info = await dialog.locator('[data-flight="info"]').boundingBox();
    if (!stage || !info) {
      return "missing";
    }
    return info.x >= stage.x + stage.width ? "beside" : "below";
  };
  expect(await places(1440, "form-card")).toBe("beside");
  expect(await places(1440, "progress-bar")).toBe("beside");
  expect(await places(800, "progress-bar")).toBe("below");
});

test("a card clicked before its thumbnail is drawn still gets room for its demo", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.route("**/thumbnails/*.html", async (route) => {
    await new Promise((resolve) => {
      setTimeout(resolve, 1500);
    });
    await route.continue();
  });
  await gotoPage(page, "/", { waitUntil: "domcontentloaded" });
  const dialog = await openPreview(page, "form-card");
  const stage = await dialog.locator('[data-flight="media"]').boundingBox();
  // Taller than the smallest stage, so the height was measured.
  expect(stage?.height).toBeGreaterThan(500);
});

test("variants that the walkthrough used to reach open in that state", async ({
  page,
}) => {
  const watch = watchBrowser(page);
  const cases = [
    ["streaming-message", "Error", "Retry"],
    ["rate-limits", "Throttled", "Throttled"],
    ["form-card", "Validation", "Enter a valid email address"],
    ["agent-status", "Steps", "Profiling the image pipeline"],
  ];
  for (const [slug, variant, shown] of cases) {
    await gotoPage(page, `/components/${slug}`, { waitUntil: "domcontentloaded" });
    // The demo is client-only, so seeing it means the page is interactive.
    await expect(demoArea(page).locator(":scope > *").first()).toBeVisible();
    await switchVariant(page, variant, true);
    await expect(demoArea(page)).toContainText(shown);
  }
  expectCleanBrowser(watch);
});

test.describe("with motion", () => {
  test.use({
    reducedMotion: "no-preference",
    contextOptions: { reducedMotion: "no-preference" },
  });

  test("the live demo mounts once the card has landed", async ({ page }) => {
    const watch = watchBrowser(page);
    await gotoPage(page, "/", { waitUntil: "domcontentloaded" });
    // The first card at the top of the page: its demo opens a list as it mounts.
    const first = page.locator("ul.grid > li > a").first();
    await first.click();
    const demo = demoArea(page);
    await expect(demo.locator(":scope > *").first()).toBeVisible();
    const moving = await page.evaluate(
      () =>
        document.querySelector('[role="dialog"] [data-flight="media"]')?.getAnimations()
          .length,
    );
    expect(moving).toBe(0);
    await expect(page.locator('[data-flight="media-copy"] > *')).toHaveCount(0);
    expectCleanBrowser(watch);
  });

  test("nothing plays until the demo is used", async ({ page }) => {
    await gotoPage(page, "/", { waitUntil: "domcontentloaded" });
    await openPreview(page, "toast-stack");
    await expect(demoArea(page).getByRole("button", { name: "Success" })).toBeVisible();
    // The old walkthrough raised its first toast within half a second.
    await page.waitForTimeout(1500);
    await expect(page.locator('[data-slot="toast"]')).toHaveCount(0);
  });

  test("every opening of a card leaves its slot empty", async ({ page }) => {
    await gotoPage(page, "/", { waitUntil: "domcontentloaded" });
    const origin = card(page, "progress-bar");
    const slot = page.locator("ul.grid > li[data-placeholder]");
    // The same card twice over, then another and back again.
    for (const slug of ["progress-bar", "progress-bar", "status-pill", "progress-bar"]) {
      const dialog = await openPreview(page, slug);
      await expect(demoArea(page).locator(":scope > *").first()).toBeVisible();
      await expect(slot).toHaveCount(1);
      await expect(card(page, slug)).toBeHidden();
      await dialog.getByRole("button", { name: "Close preview" }).click();
      await expect(page.getByRole("dialog")).toHaveCount(0);
      await expect(slot).toHaveCount(0);
    }
    await expect(origin).toBeVisible();
  });

  test("the card morphs into the preview and back", async ({ page }) => {
    const watch = watchBrowser(page);
    await gotoPage(page, "/", { waitUntil: "domcontentloaded" });
    // Smooth scrolling starts once the page is idle.
    await expect(page.locator("html")).toHaveClass(/lenis/);
    const dialog = await openPreview(page, "progress-bar");
    const origin = card(page, "progress-bar");
    await expect(origin).toBeHidden();
    const slot = page.locator("ul.grid > li[data-placeholder]");
    await expect(slot).toHaveCSS("outline-style", "dashed");
    await page.waitForTimeout(700);
    // Once at rest, no copy of the card is left inside the preview.
    await expect(page.locator('[data-flight="media-copy"] > *')).toHaveCount(0);

    await dialog.getByRole("button", { name: "Close preview" }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(origin).toBeVisible();
    await expect(slot).toHaveCount(0);

    // The page stays put behind the preview, smooth scrolling included.
    await openPreview(page, "progress-bar");
    await page.waitForTimeout(700);
    const scrolled = () => page.evaluate(() => window.scrollY);
    const before = await scrolled();
    await page.mouse.move(40, 300);
    await page.mouse.wheel(0, 800);
    await page.waitForTimeout(700);
    expect(await scrolled()).toBe(before);
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);

    // Closing before the morph has finished still leaves the page usable.
    await openPreview(page, "progress-bar");
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(origin).toBeVisible();
    expectCleanBrowser(watch);
  });
});
