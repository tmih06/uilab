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

  await toggle.click();
  await expect(toggle).toHaveText("Stop");
  // The script opens the other tabs, one after another.
  await expect(tab("Sources")).toHaveAttribute("aria-selected", "true");
  await expect(tab("Steps")).toHaveAttribute("aria-selected", "true");
  // It ends by itself.
  await expect(toggle).toHaveText("Play", { timeout: 15_000 });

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

const videoTime = (video: Locator) =>
  video.evaluate((element: HTMLVideoElement) => element.currentTime);

test.describe("on the home page", () => {
  test.use({ reducedMotion: "no-preference" });

  test("a card autoplays baked video without loading demos", async ({ page }) => {
    const demoRequests: Array<string> = [];
    const posterRequests: Array<string> = [];
    page.on("request", (request) => {
      if (/\/assets\/demo-[^/]+\.js/.test(request.url())) {
        demoRequests.push(request.url());
      }
      if (/\/thumbnails\/.+\.webp/.test(request.url())) {
        posterRequests.push(request.url());
      }
    });
    await page.goto("/", { waitUntil: "load" });
    const card = statGridCard(page);
    await settle(card);
    const video = card.locator("[data-baked-video]");
    await expect(video).toBeVisible({ timeout: 10_000 });

    await page.mouse.move(2, 2);
    await page.waitForTimeout(500);
    const before = await videoTime(video);
    await page.waitForTimeout(700);
    expect(await videoTime(video)).not.toBe(before);
    expect(await video.evaluate((element: HTMLVideoElement) => element.paused)).toBe(
      false,
    );
    expect(demoRequests).toEqual([]);
    expect(posterRequests.length).toBeLessThanOrEqual(30);

    // Even with the pointer resting on the card, playback is just the baked asset.
    // (Hovering may prefetch that one demo so opening its preview is fast.)
    const box = await card.boundingBox();
    await page.mouse.move(box!.x + box!.width / 2, box!.y + box!.height / 2);
    const hovered = await videoTime(video);
    await page.waitForTimeout(700);
    expect(await videoTime(video)).not.toBe(hovered);
  });

  test("opening a preview stops the card autoplay", async ({ page }) => {
    await page.goto("/", { waitUntil: "load" });
    const card = statGridCard(page);
    await settle(card);
    await expect(card.locator("[data-baked-video]")).toBeVisible({ timeout: 10_000 });

    await card.locator("a").click();
    const dialog = page.getByRole("dialog").first();
    await expect(dialog).toBeVisible();
    await expect(page.locator("[data-baked-video]")).toHaveCount(0);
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

  test("cards use baked assets for the current theme", async ({ page }) => {
    await page.goto("/", { waitUntil: "load" });
    const card = statGridCard(page);
    await settle(card);
    const video = card.locator("[data-baked-video]");
    await expect(video).toHaveAttribute(
      "src",
      /\/thumbnails\/stat-grid\.dark\.[a-f0-9]{12}\.mp4$/,
    );

    await page.getByRole("button", { name: "Toggle color theme" }).first().click();
    await expect(video).toHaveAttribute(
      "src",
      /\/thumbnails\/stat-grid\.light\.[a-f0-9]{12}\.mp4$/,
    );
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
    await expect(card.locator("[data-baked-video]")).toBeVisible({ timeout: 10_000 });

    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect(card.locator("[data-baked-video]")).toHaveCount(0);
    await expect(card.locator("[data-baked-poster]")).toBeVisible();
    await page.waitForTimeout(1000);
    await expect(card.locator("[data-baked-video]")).toHaveCount(0);

    await page.emulateMedia({ reducedMotion: "no-preference" });
    await expect(card.locator("[data-baked-video]")).toBeVisible({ timeout: 10_000 });
  });
});

test("cards stay still when the device asks for less motion", async ({ page }) => {
  await page.goto("/", { waitUntil: "load" });
  const card = statGridCard(page);
  await settle(card);
  await expect(card.locator("[data-baked-poster]")).toBeVisible();
  await expect(card.locator("[data-baked-video]")).toHaveCount(0);
  await expect(page.locator("[data-walkthrough-cursor]")).toHaveCount(0);
});
