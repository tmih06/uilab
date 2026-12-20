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
  // Delayed-thumbnail tests open the dialog after their artificial wait.
  await expect(dialog).toBeVisible({ timeout: 15_000 });
  return dialog;
}

// The grid only renders cards near the viewport, so scroll until this one mounts.
async function scrollCardIntoView(page: Page, slug: string) {
  const target = card(page, slug);
  await expect(async () => {
    if ((await target.count()) === 0) {
      await page.evaluate(() => window.scrollBy(0, window.innerHeight * 0.8));
      await page.waitForTimeout(150);
      throw new Error("card not rendered yet");
    }
    await target.scrollIntoViewIfNeeded({ timeout: 1000 });
  }).toPass({ timeout: 30_000 });
}

test("a card opens a preview that can be interacted with and closed", async ({
  page,
}) => {
  const watch = watchBrowser(page);
  await gotoPage(page, "/", { waitUntil: "domcontentloaded" });

  const dialog = await openPreview(page, "action-menu");
  await expect(page).toHaveURL(/\/$/);
  await expect(dialog.getByRole("heading", { name: /Action Menu/ })).toBeVisible();
  // Customization lives on the component's own page; the preview keeps the
  // interactive demo and the details.
  await expect(dialog.getByRole("radio")).toHaveCount(0);
  await expect(dialog.getByRole("region", { name: "Install" })).toHaveCount(0);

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
  });
}

test("details sit beside the demo on desktop and below it when narrow", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await gotoPage(page, "/", { waitUntil: "domcontentloaded" });
  const place = async () => {
    const dialog = page.getByRole("dialog").first();
    const stage = await dialog.locator('[data-flight="media"]').boundingBox();
    const info = await dialog.locator('[data-flight="info"]').boundingBox();
    if (!stage || !info) {
      return "missing";
    }
    return info.x >= stage.x + stage.width ? "beside" : "below";
  };
  for (const slug of ["form-card", "progress-bar"]) {
    await openPreview(page, slug);
    expect(await place()).toBe("beside");
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
  }
  await openPreview(page, "progress-bar");
  await page.setViewportSize({ width: 800, height: 900 });
  await expect.poll(place).toBe("below");
});

test("the preview toolbar stays over the details column", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await gotoPage(page, "/", { waitUntil: "domcontentloaded" });
  await scrollCardIntoView(page, "color-picker");
  const dialog = await openPreview(page, "color-picker");
  await expect(demoArea(page).locator(":scope > *").first()).toBeVisible();
  const boxes = await dialog.evaluate((root) => {
    const media = root.querySelector('[data-flight="media"]');
    const chrome = root.querySelector('[data-flight="chrome"]');
    if (!media || !chrome) {
      return null;
    }
    const m = media.getBoundingClientRect();
    const c = chrome.getBoundingClientRect();
    const p = root.getBoundingClientRect();
    return {
      mediaRight: m.right,
      chromeLeft: c.left,
      chromeRight: c.right,
      panelRight: p.right,
    };
  });
  if (!boxes) {
    throw new Error("preview media or toolbar missing");
  }
  expect(boxes.chromeLeft).toBeGreaterThanOrEqual(boxes.mediaRight);
  expect(boxes.chromeRight).toBeLessThanOrEqual(boxes.panelRight);
});

test("opening a demo's popup keeps the demo in place", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await gotoPage(page, "/", { waitUntil: "domcontentloaded" });
  await scrollCardIntoView(page, "color-picker");
  const dialog = await openPreview(page, "color-picker");
  const demo = demoArea(page).locator(":scope > *").first();
  await expect(demo).toBeVisible();
  const before = await demo.boundingBox();
  const transform = () =>
    dialog.evaluate((root) => {
      const inner = root.querySelector('[data-flight="frame"]')?.firstElementChild;
      return inner ? getComputedStyle(inner).transform : null;
    });
  const beforeTransform = await transform();
  await demoArea(page)
    .getByRole("button", { name: /^Color:/ })
    .click();
  await expect(page.getByRole("textbox", { name: "Hex color" })).toBeVisible();
  // Let the fit observer's frame run: the old bug reset the stage here.
  await page.waitForTimeout(150);
  expect(await transform()).toBe(beforeTransform);
  const after = await demo.boundingBox();
  if (!before || !after) {
    throw new Error("demo box missing");
  }
  expect(Math.abs(after.x - before.x)).toBeLessThan(1);
  expect(Math.abs(after.y - before.y)).toBeLessThan(1);
  expect(Math.abs(after.width - before.width)).toBeLessThan(1);
  expect(Math.abs(after.height - before.height)).toBeLessThan(1);
  await expect(dialog.getByRole("heading", { name: /Color Picker/ })).toBeVisible();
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
    await openPreview(page, "toast");
    await expect(demoArea(page).getByRole("button", { name: "Success" })).toBeVisible();
    // The old walkthrough raised its first toast within half a second.
    await page.waitForTimeout(1500);
    await expect(page.locator(".tst")).toHaveCount(0);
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

    // Scrolling the background keeps scrolling the page and collapses the preview.
    await openPreview(page, "progress-bar");
    await page.waitForTimeout(700);
    const scrolled = () => page.evaluate(() => window.scrollY);
    const before = await scrolled();
    await page.mouse.move(40, 300);
    await page.mouse.wheel(0, 800);
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect.poll(scrolled).toBeGreaterThan(before);

    // Closing before the morph has finished still leaves the page usable.
    await openPreview(page, "progress-bar");
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(origin).toBeVisible();
    expectCleanBrowser(watch);
  });

  test("the opening clone starts on its card and lands on the live demo", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1200, height: 800 });
    await gotoPage(page, "/", { waitUntil: "domcontentloaded" });
    await scrollCardIntoView(page, "color-picker");
    const origin = card(page, "color-picker");
    const cardBox = await origin.locator('[data-flight="media"]').boundingBox();
    if (!cardBox) {
      throw new Error("card media missing");
    }
    const cardCenter = {
      x: cardBox.x + cardBox.width / 2,
      y: cardBox.y + cardBox.height / 2,
    };
    await page.evaluate(() => {
      const original = Element.prototype.animate;
      Element.prototype.animate = function (
        this: Element,
        ...args: Parameters<Element["animate"]>
      ) {
        const animation = original.apply(this, args);
        if (this.closest("[data-flight]")) {
          animation.pause();
        }
        return animation;
      };
    });
    await origin.click();
    await expect(page.getByRole("dialog").first()).toBeVisible();
    const cloneCenter = () =>
      page.evaluate(() => {
        const el = document.querySelector('[data-flight="media-copy"] > *');
        if (!el) {
          return null;
        }
        const r = el.getBoundingClientRect();
        return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
      });
    await expect.poll(cloneCenter).not.toBeNull();
    const start = await cloneCenter();
    if (!start) {
      throw new Error("opening clone missing");
    }
    expect(Math.abs(start.x - cardCenter.x)).toBeLessThan(4);
    expect(Math.abs(start.y - cardCenter.y)).toBeLessThan(4);
    await page.evaluate(() => {
      for (const animation of document.getAnimations()) {
        try {
          animation.finish();
        } catch {
          animation.cancel();
        }
      }
    });
    const live = demoArea(page).locator(":scope > *").first();
    await expect(live).toBeVisible();
    await page.waitForTimeout(150);
    const arrived = await cloneCenter();
    const liveBox = await live.boundingBox();
    if (!arrived || !liveBox) {
      throw new Error("arrived clone or live demo missing");
    }
    expect(Math.abs(arrived.x - (liveBox.x + liveBox.width / 2))).toBeLessThan(3);
    expect(Math.abs(arrived.y - (liveBox.y + liveBox.height / 2))).toBeLessThan(3);
  });

  test("collapsing from a modified demo flies the demo back as it was left", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await gotoPage(page, "/", { waitUntil: "domcontentloaded" });
    await scrollCardIntoView(page, "color-picker");
    const dialog = await openPreview(page, "color-picker");
    await expect
      .poll(() =>
        dialog.evaluate(() => !document.querySelector('[data-flight="media-copy"] > *')),
      )
      .toBeTruthy();

    // Modify the demo and collapse while its popup is still open, so the
    // preview cannot fly the live demo home with the popup attached.
    await demoArea(page)
      .getByRole("button", { name: /^Color:/ })
      .click();
    await expect(page.getByRole("textbox", { name: "Hex color" })).toBeVisible();
    await page
      .getByRole("button", { name: /Use #7c3aed/i })
      .first()
      .click();
    await expect(demoArea(page)).toContainText(/#7c3aed/i);

    await page.evaluate(() => {
      const original = Element.prototype.animate;
      Element.prototype.animate = function (
        this: Element,
        ...args: Parameters<Element["animate"]>
      ) {
        const animation = original.apply(this, args);
        if (this.closest("[data-flight]")) {
          animation.pause();
        }
        return animation;
      };
    });
    await page.getByRole("button", { name: "Close preview" }).click();

    // The flying copy is the modified live demo at its fitted size, with no
    // popup riding along — never an oversized snapshot of the card thumbnail.
    const flying = () =>
      page.evaluate(() => {
        const el = document.querySelector(
          '[data-flight="media-copy"] [data-testid="component-demo"] > *',
        );
        if (!el) {
          return null;
        }
        const r = el.getBoundingClientRect();
        return {
          width: r.width,
          text: el.textContent ?? "",
          popoverOpen: !!el.querySelector(":popover-open"),
        };
      });
    await expect.poll(flying).not.toBeNull();
    const start = await flying();
    if (!start) {
      throw new Error("flying demo missing");
    }
    expect(start.width).toBeLessThanOrEqual(180);
    expect(start.text.toLowerCase()).toContain("#7c3aed");
    expect(start.popoverOpen).toBe(false);

    await page.evaluate(() => {
      for (const animation of document.getAnimations()) {
        try {
          animation.finish();
        } catch {
          animation.cancel();
        }
      }
    });
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(card(page, "color-picker")).toBeVisible();
  });
});
