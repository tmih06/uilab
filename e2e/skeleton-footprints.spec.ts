import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { catalog } from "../src/lib/catalog";
import { demoArea, gotoComponent, mockExternalServices, switchVariant } from "./helpers";

const skeletonEntries = catalog.filter(
  (entry) => entry.status === "ready" && entry.variants.includes("Skeleton"),
);

test.beforeEach(async ({ page }) => {
  await mockExternalServices(page);
});

/** Largest visible box in the demo: normally the component's outer shell. */
async function visibleFootprint(page: Page) {
  const box = await demoArea(page).evaluate((root) => {
    let best: { width: number; height: number; area: number } | null = null;
    for (const el of Array.from(root.querySelectorAll("*"))) {
      const style = getComputedStyle(el);
      if (
        style.display === "none" ||
        style.display === "contents" ||
        style.visibility === "hidden" ||
        style.position === "fixed"
      ) {
        continue;
      }
      const rect = el.getBoundingClientRect();
      const area = rect.width * rect.height;
      if (rect.width < 20 || rect.height < 10) {
        continue;
      }
      if (!best || area > best.area) {
        best = { width: rect.width, height: rect.height, area };
      }
    }
    return best;
  });
  expect(box).not.toBeNull();
  return box!;
}

async function settledFootprint(page: Page) {
  await expect(demoArea(page).locator(":scope *").first()).toBeAttached();
  await page.waitForTimeout(300);
  return visibleFootprint(page);
}

for (const entry of skeletonEntries) {
  test(`${entry.slug} skeleton keeps the filled component footprint`, async ({
    page,
  }) => {
    await gotoComponent(page, entry.slug);
    const filled = await settledFootprint(page);

    await switchVariant(page, "Skeleton", true);
    const skeleton = await settledFootprint(page);

    expect(Math.abs(skeleton.width - filled.width)).toBeLessThanOrEqual(1);
    expect(Math.abs(skeleton.height - filled.height)).toBeLessThanOrEqual(1);

    await switchVariant(page, entry.variants[0], true);
    const loading = page
      .getByTestId("playground-controls")
      .locator("label")
      .filter({ has: page.getByText("Loading", { exact: true }) })
      .getByRole("switch");
    await loading.click();
    await expect(loading).toBeChecked();
    const refetching = await settledFootprint(page);

    expect(Math.abs(refetching.width - filled.width)).toBeLessThanOrEqual(1);
    expect(Math.abs(refetching.height - filled.height)).toBeLessThanOrEqual(1);
  });
}
