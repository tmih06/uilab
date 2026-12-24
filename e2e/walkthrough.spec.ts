import { expect, test } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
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

const componentCard = (page: Page, slug: string) =>
  page
    .locator("#content ul.grid > li")
    .filter({ has: page.locator(`:scope > a[href="/components/${slug}"]`) })
    .first();

const statGridCard = (page: Page) => componentCard(page, "stat-grid");

// The grid is replaced once when the page hydrates, so scroll to the card that stays.
const settle = (card: Locator) =>
  expect(async () => {
    await card.scrollIntoViewIfNeeded({ timeout: 1000 });
  }).toPass();

test("Play walks through a component and Stop puts it back", async ({ page }) => {
  const watch = watchBrowser(page);
  await gotoComponent(page, "tab-panels");
  const toggle = page.getByTestId("walkthrough-toggle");
  await expect(toggle).toHaveText("Play");
  const tab = (name: string) => demoArea(page).getByRole("tab", { name });
  await expect(tab("Answer")).toHaveAttribute("aria-selected", "true");

  const keyboardFocus = page.waitForSelector("[data-walkthrough-focus]", {
    state: "attached",
    timeout: 15_000,
  });
  await toggle.click();
  await expect(toggle).toHaveText("Stop");
  // The script opens the other tabs, one after another.
  await expect(tab("Sources")).toHaveAttribute("aria-selected", "true");
  await expect(tab("Steps")).toHaveAttribute("aria-selected", "true");
  // It finishes with a keyboard-only navigation pass whose keys are visible.
  await keyboardFocus;
  await expect(page.locator("[data-playback-keystrokes]")).toContainText("Tab");
  // It ends by itself.
  await expect(toggle).toHaveText("Play", { timeout: 15_000 });
  await expect(page.locator("[data-playback-keystrokes]")).toHaveCount(0);

  await toggle.click();
  await toggle.click();
  await expect(toggle).toHaveText("Play");
  await expect(tab("Answer")).toHaveAttribute("aria-selected", "true");
  expectCleanBrowser(watch);
});

test("a demo with a sequence of its own plays it from Play", async ({ page }) => {
  await gotoComponent(page, "stat-grid");
  const stage = demoArea(page);
  await expect(stage).toContainText("$47.1k");
  const toggle = page.getByTestId("walkthrough-toggle");
  await expect(async () => {
    await toggle.click();
    await expect(toggle).toHaveText("Stop", { timeout: 800 });
  }).toPass();
  await expect(stage).toContainText("$48.3k", { timeout: 15_000 });
  await page.getByRole("button", { name: "Reset" }).click();
  await expect(stage).toContainText("$47.1k");
});

test("a self-playing demo finishes with keyboard-only navigation", async ({ page }) => {
  await gotoComponent(page, "agent-question");
  const toggle = page.getByTestId("walkthrough-toggle");
  const keyboardFocus = page.waitForSelector("[data-walkthrough-focus]", {
    state: "attached",
    timeout: 15_000,
  });
  await toggle.click();
  await expect(toggle).toHaveText("Stop");
  await keyboardFocus;
  await expect(page.locator("[data-playback-keystrokes]")).toContainText("Tab");
  await expect(toggle).toHaveText("Play", { timeout: 15_000 });
});

test("taking over ends the walkthrough", async ({ page }) => {
  await gotoComponent(page, "segmented-control");
  const toggle = page.getByTestId("walkthrough-toggle");
  const ask = demoArea(page).getByRole("radio", { name: "Ask" });
  await expect(ask).toBeVisible();
  // The page answers a moment after it appears, so a first click can come too early.
  await expect(async () => {
    await toggle.click();
    await expect(toggle).toHaveText("Stop", { timeout: 800 });
  }).toPass();
  await ask.click();
  await expect(toggle).toHaveText("Play");
});

const playback = (card: Locator) => card.locator("[data-baked-playback] video");
const poster = (card: Locator) => card.locator("[data-baked-picture]");
const videoTime = (video: Locator) =>
  video.evaluate((element: HTMLVideoElement) => element.currentTime);
const videoSrc = (video: Locator) =>
  video.evaluate((element: HTMLVideoElement) => element.getAttribute("src") ?? "");
const posterSrc = (img: Locator) =>
  img.evaluate((element: HTMLImageElement) => element.getAttribute("src") ?? "");

test.describe("on the home page", () => {
  test.use({ reducedMotion: "no-preference" });

  test("a card autoplays baked video without loading demos", async ({ page }) => {
    const demoRequests: Array<string> = [];
    const videoRequests: Array<string> = [];
    page.on("request", (request) => {
      if (/\/assets\/demo-[^/]+\.js/.test(request.url())) {
        demoRequests.push(request.url());
      }
      if (/\/thumbnails\/.+\.(?:mp4|webm)$/.test(request.url())) {
        videoRequests.push(request.url());
      }
    });
    await page.goto("/", { waitUntil: "load" });
    const card = statGridCard(page);
    await settle(card);
    const player = playback(card);
    await expect(player).toBeVisible({ timeout: 10_000 });

    await page.mouse.move(2, 2);
    await expect.poll(() => videoTime(player), { timeout: 5000 }).toBeGreaterThan(0);
    expect(demoRequests).toEqual([]);
    // Only nearby cards' videos load (12 concurrent slots plus the ahead of
    // viewport rotation), never the whole 91-card catalog.
    expect(new Set(videoRequests).size).toBeLessThanOrEqual(40);

    // Hovering prioritizes this card's baked video playback without mounting a demo.
    const box = await card.boundingBox();
    await page.mouse.move(box!.x + box!.width / 2, box!.y + box!.height / 2);
    const beforeHover = await videoTime(player);
    await expect.poll(() => videoTime(player), { timeout: 5000 }).not.toBe(beforeHover);
  });

  test("a card below the fold plays before it is scrolled to", async ({ page }) => {
    // A narrow viewport shows few cards, so the first-play rotation reaches
    // cards registered ahead of the viewport while still below the fold:
    // by the time a scroll arrives, their playback is already under way.
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto("/", { waitUntil: "load" });
    await expect
      .poll(
        () =>
          page.evaluate(() => {
            const viewportHeight = window.innerHeight;
            return [
              ...document.querySelectorAll<HTMLVideoElement>(
                "[data-baked-playback] video",
              ),
            ].some((video) => {
              const rect = video.getBoundingClientRect();
              return rect.top >= viewportHeight && !video.paused && video.currentTime > 0;
            });
          }),
        { timeout: 20_000 },
      )
      .toBe(true);
  });

  test("opening a preview stops the card autoplay", async ({ page }) => {
    await page.goto("/", { waitUntil: "load" });
    const card = statGridCard(page);
    await settle(card);
    await expect(playback(card)).toBeVisible({ timeout: 10_000 });

    await card.locator("a").click();
    const dialog = page.getByRole("dialog").first();
    await expect(dialog).toBeVisible();
    await expect(page.locator("[data-baked-playback] video")).toHaveCount(0);
    const demo = dialog.getByTestId("component-demo");
    await expect(demo).toContainText("$47.1k", { timeout: 10_000 });
    await page.waitForTimeout(4000);
    await expect(demo).toContainText("$47.1k");
    await expect(demo).not.toContainText("$47.9k");
    await expect(page.locator("[data-walkthrough-cursor]")).toHaveCount(0);
  });

  test("the walkthroughs leave an open preview alone", async ({ page }) => {
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await page.locator('#content ul.grid > li > a[href="/components/surface"]').click();
    await expect(page.getByRole("dialog").first()).toBeVisible();
    await page.waitForTimeout(6000);
    await expect(page.getByRole("dialog").first()).toBeVisible();
  });

  test("cards switch baked posters and video when the theme toggles", async ({
    page,
  }) => {
    await page.goto("/", { waitUntil: "load" });
    const card = statGridCard(page);
    await settle(card);
    const player = playback(card);
    const img = poster(card);
    await expect(player).toBeVisible({ timeout: 10_000 });
    await expect.poll(() => posterSrc(img)).toContain(".dark.");
    await expect.poll(() => videoSrc(player)).toContain(".dark.");

    await page.getByRole("button", { name: "Toggle color theme" }).first().click();
    await expect.poll(() => posterSrc(img)).toContain(".light.");
    await expect.poll(() => videoSrc(player)).toContain(".light.");
  });

  test("a quick-view keyboard pass stays inside the demo", async ({ page }) => {
    await page.goto("/", { waitUntil: "load" });
    const card = componentCard(page, "segmented-control");
    await settle(card);
    await card.locator("a").click();

    const dialog = page.getByRole("dialog").first();
    const demo = dialog.getByTestId("component-demo");
    await expect(demo).toBeVisible({ timeout: 10_000 });
    const keyboardFocus = page.waitForSelector("[data-walkthrough-focus]", {
      state: "attached",
      timeout: 15_000,
    });
    await dialog.getByTestId("walkthrough-toggle").click();
    await keyboardFocus;
    await expect(demo.locator("[data-walkthrough-focus]")).toHaveCount(1);
    await expect(dialog.locator("[data-playback-keystrokes]")).toContainText("Tab");
    await expect(dialog.getByTestId("walkthrough-toggle")).toHaveText("Play", {
      timeout: 15_000,
    });
    await expect(dialog).toBeVisible();
  });

  test("stopping a quick-view script puts it back", async ({ page }) => {
    await page.goto("/", { waitUntil: "load" });
    const card = componentCard(page, "agent-avatar");
    await settle(card);
    await page.mouse.move(2, 2);
    await card.locator("a").click();

    const dialog = page.getByRole("dialog").first();
    await expect(dialog).toBeVisible();
    const demo = dialog.getByTestId("component-demo");
    const seed = demo.locator("input").first();
    await expect(seed).toHaveValue("Maria Mitchell", { timeout: 10_000 });

    const toggle = dialog.getByTestId("walkthrough-toggle");
    await toggle.click();
    await expect(toggle).toHaveText("Stop");
    await expect(seed).not.toHaveValue("Maria Mitchell", { timeout: 10_000 });
    await toggle.click();

    await expect(toggle).toHaveText("Play");
    await expect(seed).toHaveValue("Maria Mitchell");
    await expect(demo).toContainText("96px");
    await expect(demo).not.toContainText("Rivera");
  });

  test("cards follow a reduced-motion change", async ({ page }) => {
    await page.goto("/", { waitUntil: "load" });
    const card = statGridCard(page);
    await settle(card);
    await expect(playback(card)).toBeVisible({ timeout: 10_000 });

    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect(playback(card)).toHaveCount(0);
    await expect(card.locator("[data-baked-picture]")).toBeVisible();
    await page.waitForTimeout(1000);
    await expect(playback(card)).toHaveCount(0);

    await page.emulateMedia({ reducedMotion: "no-preference" });
    await expect(playback(card)).toBeVisible({ timeout: 10_000 });
  });
});

test("cards stay still when the device asks for less motion", async ({ page }) => {
  await page.goto("/", { waitUntil: "load" });
  const card = statGridCard(page);
  await settle(card);
  await expect(card.locator("[data-baked-picture]")).toBeVisible();
  await expect(playback(card)).toHaveCount(0);
  await expect(page.locator("[data-walkthrough-cursor]")).toHaveCount(0);
});
