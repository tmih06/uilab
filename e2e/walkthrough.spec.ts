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
  await page.getByTestId("walkthrough-toggle").click();
  await expect(stage).toContainText("$48.3k", { timeout: 15_000 });
  await page.getByRole("button", { name: "Reset" }).click();
  await expect(stage).toContainText("$47.1k");
});

test("taking over ends the walkthrough", async ({ page }) => {
  await gotoComponent(page, "segmented-control");
  const toggle = page.getByTestId("walkthrough-toggle");
  await toggle.click();
  await expect(toggle).toHaveText("Stop");
  await demoArea(page).getByRole("radio", { name: "Ask" }).click();
  await expect(toggle).toHaveText("Play");
});

test.describe("on the home page", () => {
  test.use({ reducedMotion: "no-preference" });

  test("a card plays itself and rests under the pointer", async ({ page }) => {
    await page.goto("/", { waitUntil: "domcontentloaded" });
    const card = page
      .locator("#content ul.grid > li")
      .filter({ has: page.locator('a[href="/components/stat-grid"]') });
    await card.scrollIntoViewIfNeeded();
    await page.mouse.move(2, 2);
    // The run starts at $47.1k and moves on without a click.
    await expect(card).toContainText("$47.9k", { timeout: 20_000 });
    await expect(page.getByRole("dialog")).toHaveCount(0);

    // Resting the pointer on it puts it back to the still start state, and it stays.
    const box = await card.boundingBox();
    await page.mouse.move(box!.x + box!.width / 2, box!.y + 60);
    await expect(card).toContainText("$47.1k", { timeout: 5000 });
    await page.waitForTimeout(3500);
    await expect(card).toContainText("$47.1k");
    await expect(card).not.toContainText("$47.9k");

    // Moving away lets it play again.
    await page.mouse.move(2, 2);
    await expect(card).toContainText("$47.9k", { timeout: 20_000 });
  });

  test("the walkthroughs leave an open preview alone", async ({ page }) => {
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await page.locator('#content ul.grid > li > a[href="/components/surface"]').click();
    await expect(page.getByRole("dialog").first()).toBeVisible();
    await page.waitForTimeout(6000);
    await expect(page.getByRole("dialog").first()).toBeVisible();
  });
});

test("cards stay still when the device asks for less motion", async ({ page }) => {
  await page.goto("/", { waitUntil: "domcontentloaded" });
  const card = page
    .locator("#content ul.grid > li")
    .filter({ has: page.locator('a[href="/components/stat-grid"]') });
  await card.scrollIntoViewIfNeeded();
  await page.waitForTimeout(4000);
  await expect(card).not.toContainText("$47.9k");
  await expect(page.locator("[data-walkthrough-cursor]")).toHaveCount(0);
});
