import { test, expect } from "@playwright/test";
import { catalog } from "../src/lib/catalog";
import { matchesFilter } from "../src/lib/catalog-filter";
import {
  expectCleanBrowser,
  gotoPage,
  mockExternalServices,
  openCommandPalette,
  watchBrowser,
} from "./helpers";

const total = catalog.length;
const showing = (filter: Parameters<typeof matchesFilter>[1]) =>
  `Showing ${catalog.filter((entry) => matchesFilter(entry, filter)).length} of ${total} components`;

test.beforeEach(async ({ page }) => {
  await mockExternalServices(page);
});

test("section pills filter the catalog and persist in the URL", async ({ page }) => {
  const watch = watchBrowser(page);
  await gotoPage(page, "/", { waitUntil: "domcontentloaded" });

  const counter = page.getByText(/^Showing \d+ of \d+ components$/);
  await expect(counter).toHaveText(showing({}));

  const reuse = page.getByRole("navigation", { name: "Reuse" });
  await reuse.getByRole("link", { name: /^Scenario-specific/ }).click();
  await expect(page).toHaveURL(/\?reuse=scenario$/);
  await expect(counter).toHaveText(showing({ reuse: "scenario" }));
  await expect(page.getByRole("link", { name: /Inbox Cleanup/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /Action Button/ })).toHaveCount(0);

  const category = page.getByRole("navigation", { name: "Category" });
  await category.getByRole("link").nth(1).click();
  await expect(page).toHaveURL(/\?reuse=scenario&category=\w+$/);
  const filtered = await counter.textContent();

  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(counter).toHaveText(filtered ?? "");

  await page.goBack();
  await expect(counter).toHaveText(showing({ reuse: "scenario" }));
  await reuse.getByRole("link", { name: /^All/ }).click();
  await expect(counter).toHaveText(showing({}));

  expectCleanBrowser(watch);
});

test.describe("with motion", () => {
  test.use({
    reducedMotion: "no-preference",
    contextOptions: { reducedMotion: "no-preference" },
  });

  test("clicking again mid-animation settles on the last filter", async ({ page }) => {
    const watch = watchBrowser(page);
    await gotoPage(page, "/", { waitUntil: "domcontentloaded" });
    const counter = page.getByText(/^Showing \d+ of \d+ components$/);
    await expect(counter).toHaveText(showing({}));
    expect(
      await page.evaluate(() => matchMedia("(prefers-reduced-motion: reduce)").matches),
    ).toBe(false);

    const reuse = page.getByRole("navigation", { name: "Reuse" });
    await reuse.getByRole("link", { name: /^Scenario-specific/ }).click();
    // The content below the pills slides rather than jumping.
    await expect
      .poll(() =>
        page.evaluate(
          () => document.querySelector("#content ul.grid")?.getAnimations().length,
        ),
      )
      .toBeGreaterThan(0);
    await reuse.getByRole("link", { name: /^AI product/ }).click();
    await reuse.getByRole("link", { name: /^Scenario-specific/ }).click();

    const cards = page.locator("#content ul.grid").first().locator(":scope > li:visible");
    const expected = catalog.filter((entry) =>
      matchesFilter(entry, { reuse: "scenario" }),
    ).length;
    await expect(cards).toHaveCount(expected);
    await expect(page.getByRole("navigation", { name: "Category" })).toHaveCount(1);
    expectCleanBrowser(watch);
  });
});

test("command palette searches component tags", async ({ page }) => {
  const watch = watchBrowser(page);
  await gotoPage(page, "/", { waitUntil: "domcontentloaded" });

  await openCommandPalette(page);
  const dialog = page.getByRole("dialog");
  await dialog
    .getByRole("combobox", { name: /search components and docs/i })
    .fill("scenario-specific");
  await expect(page.getByRole("option", { name: /Inbox Cleanup/ })).toBeVisible();
  await expect(page.getByRole("option", { name: /Action Button/ })).toHaveCount(0);
  expectCleanBrowser(watch);
});
