import { expect, test } from "@playwright/test";
import {
  demoArea,
  expectCleanBrowser,
  gotoPage,
  mockExternalServices,
  watchBrowser,
} from "./helpers";

test.beforeEach(async ({ page }) => {
  await mockExternalServices(page);
});

test("boards index lists the dashboard board", async ({ page }) => {
  const watch = watchBrowser(page);
  await gotoPage(page, "/boards");
  await expect(page.getByRole("heading", { name: "Boards" })).toBeVisible();
  await expect(page.getByRole("link", { name: /Dashboard/ })).toHaveAttribute(
    "href",
    "/boards/dashboard",
  );
  expectCleanBrowser(watch);
});

test("board ground is a full-screen multi-frame canvas", async ({ page }) => {
  const watch = watchBrowser(page);
  await gotoPage(page, "/boards/dashboard");

  const ground = page.getByTestId("board-ground");
  await expect(ground).toBeVisible();

  // The ground owns the viewport: no docs header/footer, no page scroll.
  const box = await ground.boundingBox();
  const viewport = page.viewportSize();
  expect(box).not.toBeNull();
  expect(viewport).not.toBeNull();
  if (box && viewport) {
    expect(Math.abs(box.height - viewport.height)).toBeLessThanOrEqual(2);
  }
  await expect(page.locator("header")).toHaveCount(0);

  // All three frames of the dashboard board are placed on the canvas.
  await expect(demoArea(page)).toBeVisible();
  for (const id of ["overview", "foundations", "mobile"]) {
    await expect(page.locator(`[data-board-frame="${id}"]`)).toBeVisible();
  }
  // Frame labels live in each frame's header (the same text also appears in
  // the layers panel, so scope the assertions to the frame elements).
  await expect(
    page.locator('[data-board-frame="overview"]').getByText(/Dashboard \/ Overview/),
  ).toBeVisible();
  await expect(
    page.locator('[data-board-frame="foundations"]').getByText(/System \/ Foundations/),
  ).toBeVisible();

  // The initial fit must centre the whole board inside the canvas panel —
  // no frame may slide under the right inspector panel.
  const framesInsideCanvas = await page.evaluate(() => {
    const panel = document.querySelector(".pg-canvas-panel")?.getBoundingClientRect();
    if (!panel) {
      return false;
    }
    return [...document.querySelectorAll("[data-board-frame]")].every((el) => {
      const r = el.getBoundingClientRect();
      return r.left >= panel.left && r.right <= panel.right && r.top >= panel.top;
    });
  });
  expect(framesInsideCanvas).toBe(true);

  // OpenPencil workbench chrome is present.
  await expect(page.getByTestId("canvas-toolbar")).toBeVisible();
  await expect(page.getByTestId("canvas-layers-sidebar")).toBeVisible();
  await expect(page.getByTestId("playground-controls")).toBeVisible();

  expectCleanBrowser(watch);
});

test("ctrl+wheel zooms the board around the cursor", async ({ page }) => {
  await gotoPage(page, "/boards/dashboard");
  const zoomLabel = page
    .locator("[data-testid='canvas-toolbar']")
    .getByText(/^\d+%$/)
    .first();
  await expect(zoomLabel).toBeVisible();
  // The initial fit-to-view lands on mount; wait for the label to settle
  // before capturing the "before" value so the fit itself isn't the change.
  await expect
    .poll(async () => (await zoomLabel.textContent())?.trim(), { timeout: 10_000 })
    .not.toBe("");
  await page.waitForTimeout(300);
  const settled = (await zoomLabel.textContent())?.trim();
  await expect
    .poll(async () => (await zoomLabel.textContent())?.trim(), { timeout: 10_000 })
    .toBe(settled);
  const before = settled;

  await demoArea(page).evaluate((el) => {
    const rect = el.getBoundingClientRect();
    el.dispatchEvent(
      new WheelEvent("wheel", {
        ctrlKey: true,
        deltaY: -600,
        clientX: rect.left + rect.width / 2,
        clientY: rect.top + rect.height / 2,
        bubbles: true,
        cancelable: true,
      }),
    );
  });

  await expect
    .poll(async () => (await zoomLabel.textContent())?.trim(), { timeout: 10_000 })
    .not.toBe(before);
});

test("board ground fits a 360px phone viewport without sideways scroll", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await gotoPage(page, "/boards/dashboard");
  await expect(page.getByTestId("board-ground")).toBeVisible();
  await expect(page.locator('[data-board-frame="overview"]')).toBeVisible();
  const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(scrollWidth).toBeLessThanOrEqual(360);
});

test("dragging a frame by its label header moves the frame", async ({ page }) => {
  await gotoPage(page, "/boards/dashboard");
  const overview = page.locator('[data-board-frame="overview"]');
  await expect(overview).toBeVisible();
  await page.waitForTimeout(400);

  const before = await overview.boundingBox();
  expect(before).not.toBeNull();
  const header = overview.locator("div[data-inspect]");
  const headerBox = await header.boundingBox();
  expect(headerBox).not.toBeNull();
  if (!before || !headerBox) {
    return;
  }

  const startX = headerBox.x + headerBox.width / 2;
  const startY = headerBox.y + headerBox.height / 2;
  await page.mouse.move(startX, startY);
  await page.mouse.down();
  for (let i = 1; i <= 10; i++) {
    await page.mouse.move(startX + i * 12, startY + i * 6);
    await page.waitForTimeout(16);
  }
  await page.mouse.up();

  await expect
    .poll(
      async () => {
        const box = await overview.boundingBox();
        return box ? Math.round(box.x - before.x) : 0;
      },
      { timeout: 10_000 },
    )
    .toBe(120);
  const after = await overview.boundingBox();
  expect(after).not.toBeNull();
  if (after) {
    expect(Math.round(after.y - before.y)).toBe(60);
  }
});

test("dragging the frame edge handle resizes the frame and commits", async ({ page }) => {
  await gotoPage(page, "/boards/dashboard");
  const overview = page.locator('[data-board-frame="overview"]');
  await expect(overview).toBeVisible();
  await page.waitForTimeout(400);

  const widthBefore = await overview.evaluate((el: HTMLElement) => el.offsetWidth);
  await overview.hover();
  const handle = overview.getByRole("separator");
  const handleBox = await handle.boundingBox();
  expect(handleBox).not.toBeNull();
  if (!handleBox) {
    return;
  }

  const startX = handleBox.x + handleBox.width / 2;
  const startY = handleBox.y + handleBox.height / 2;
  await page.mouse.move(startX, startY);
  await page.mouse.down();
  for (let i = 1; i <= 15; i++) {
    await page.mouse.move(startX + i * 6, startY);
    await page.waitForTimeout(16);
  }
  await page.mouse.up();

  await expect
    .poll(async () => overview.evaluate((el: HTMLElement) => el.offsetWidth), {
      timeout: 10_000,
    })
    .toBeGreaterThan(widthBefore + 100);

  // The committed width is reflected in the frame readout.
  const widthAfter = await overview.evaluate((el: HTMLElement) => el.offsetWidth);
  await expect
    .poll(
      async () =>
        (await overview.getByTestId("stage-width-readout").textContent())?.trim(),
      { timeout: 10_000 },
    )
    .toContain(`${widthAfter} ×`);
});
