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

test.describe("on the home page", () => {
  test.use({ reducedMotion: "no-preference" });

  test("a card plays itself and rests under the pointer", async ({ page }) => {
    await page.goto("/", { waitUntil: "load" });
    const card = statGridCard(page);
    await settle(card);
    await page.mouse.move(2, 2);
    // The run starts at $47.1k and moves on without a click.
    await expect(card).toContainText("$47.9k", { timeout: 20_000 });
    await expect(page.getByRole("dialog")).toHaveCount(0);

    // Resting the pointer on it puts it back to the still start state, and it stays.
    const box = await card.boundingBox();
    await page.mouse.move(box!.x + box!.width / 2, box!.y + box!.height / 2);
    await expect(card).toContainText("$47.1k", { timeout: 5000 });
    await page.waitForTimeout(3500);
    await expect(card).toContainText("$47.1k");
    await expect(card).not.toContainText("$47.9k");

    // Moving away lets it play again.
    await page.mouse.move(2, 2);
    await expect(card).toContainText("$47.9k", { timeout: 20_000 });
  });

  test("opening a preview stops the card autoplay", async ({ page }) => {
    await page.goto("/", { waitUntil: "load" });
    const card = statGridCard(page);
    await settle(card);
    await page.mouse.move(2, 2);
    await expect(card).toContainText("$47.9k", { timeout: 20_000 });

    await card.locator("a").click();
    const dialog = page.getByRole("dialog").first();
    await expect(dialog).toBeVisible();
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

  test("the avatar playground card plays its script", async ({ page }) => {
    await page.goto("/", { waitUntil: "load" });
    const card = componentCard(page, "agent-avatar");
    await settle(card);
    await page.mouse.move(2, 2);
    await expect(card.locator("input").first()).toHaveValue(/Rivera/, {
      timeout: 20_000,
    });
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
    await page.mouse.move(2, 2);
    await expect(card).toContainText("$47.9k", { timeout: 20_000 });

    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect(card).toContainText("$47.1k", { timeout: 5000 });
    await expect(page.locator("[data-walkthrough-cursor]")).toHaveCount(0);
    await page.waitForTimeout(3500);
    await expect(card).not.toContainText("$47.9k");

    await page.emulateMedia({ reducedMotion: "no-preference" });
    await expect(card).toContainText("$47.9k", { timeout: 20_000 });
  });
});

test("cards stay still when the device asks for less motion", async ({ page }) => {
  await page.goto("/", { waitUntil: "load" });
  const card = statGridCard(page);
  await settle(card);
  await page.waitForTimeout(4000);
  await expect(card).not.toContainText("$47.9k");
  await expect(page.locator("[data-walkthrough-cursor]")).toHaveCount(0);
});
