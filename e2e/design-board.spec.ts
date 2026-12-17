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

test("artboards select, nudge, resize and zoom like a design canvas", async ({
  page,
}) => {
  const watch = watchBrowser(page);
  await gotoComponent(page, "design-board");
  const demo = demoArea(page);
  const overview = demo.getByRole("button", { name: "Select Dashboard / Overview" });
  await expect(overview).toBeVisible();

  await overview.click();
  await expect(overview).toHaveAttribute("aria-current", "true");
  await expect(demo.getByRole("spinbutton", { name: "X", exact: true })).toHaveValue("0");
  await page.keyboard.press("ArrowRight");
  await expect(demo.getByRole("spinbutton", { name: "X", exact: true })).toHaveValue("1");
  await page.keyboard.press("Shift+ArrowDown");
  await expect(demo.getByRole("spinbutton", { name: "Y", exact: true })).toHaveValue(
    "10",
  );

  await demo.getByRole("separator", { name: "Resize Dashboard / Overview" }).click();
  await page.keyboard.press("ArrowRight");
  await expect(demo.getByRole("spinbutton", { name: "Width", exact: true })).toHaveValue(
    "764",
  );

  const zoomText = () =>
    demo.evaluate((root) =>
      Array.from(root.querySelectorAll("button"))
        .map((button) => button.textContent?.trim() ?? "")
        .find((text) => /^\d+%$/.test(text)),
    );
  const beforeZoom = await zoomText();
  await demo.getByRole("button", { name: "Zoom in" }).click();
  await expect.poll(zoomText).not.toBe(beforeZoom);

  const layers = demo.getByRole("navigation", { name: "Layers" });
  await layers.getByRole("button", { name: "System / Foundations" }).click();
  await expect(demo.getByRole("spinbutton", { name: "Width", exact: true })).toHaveValue(
    "360",
  );
  expectCleanBrowser(watch);
});

test("the compact board starts usable at 360px", async ({ page }) => {
  const watch = watchBrowser(page);
  await page.setViewportSize({ width: 360, height: 640 });
  await gotoComponent(page, "design-board");
  const demo = demoArea(page);
  await expect(
    demo.getByRole("button", { name: "Select Dashboard / Overview" }),
  ).toBeVisible();

  const layers = demo.getByRole("navigation", { name: "Layers" });
  await expect(layers).toBeVisible();
  const overviewLayer = layers.getByRole("button", { name: "Dashboard / Overview" });
  await overviewLayer.click();
  await expect(overviewLayer).toHaveAttribute("aria-current", "true");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
  expectCleanBrowser(watch);
});

test("the walkthrough plays the board editing sequence", async ({ page }) => {
  const watch = watchBrowser(page);
  await gotoComponent(page, "design-board");
  const toggle = page.getByTestId("walkthrough-toggle");
  await expect(toggle).toHaveText("Play");
  await toggle.click();
  await expect(toggle).toHaveText("Stop");

  const foundations = demoArea(page).getByRole("button", {
    name: "Select System / Foundations",
  });
  await expect(foundations).toHaveAttribute("aria-current", "true", { timeout: 10_000 });
  await expect(toggle).toHaveText("Play", { timeout: 15_000 });
  expectCleanBrowser(watch);
});
