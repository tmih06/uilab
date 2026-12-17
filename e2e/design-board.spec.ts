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

  const xBeforeDrag = await demo
    .getByRole("spinbutton", { name: "X", exact: true })
    .inputValue();
  const artboardBox = await demo.locator("[data-board-artboard]").first().boundingBox();
  expect(artboardBox).not.toBeNull();
  if (!artboardBox) {
    return;
  }
  await page.mouse.move(
    artboardBox.x + artboardBox.width * 0.5,
    artboardBox.y + artboardBox.height * 0.55,
  );
  await page.mouse.down();
  await page.mouse.move(
    artboardBox.x + artboardBox.width * 0.5 + 48,
    artboardBox.y + artboardBox.height * 0.55 + 28,
    { steps: 5 },
  );
  await page.mouse.up();
  await expect
    .poll(async () =>
      demo.getByRole("spinbutton", { name: "X", exact: true }).inputValue(),
    )
    .not.toBe(xBeforeDrag);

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

test("wheel, space drag and zoom shortcuts move only the board camera", async ({
  page,
}) => {
  const watch = watchBrowser(page);
  await gotoComponent(page, "design-board");
  const demo = demoArea(page);
  const viewport = demo.getByRole("group", { name: "Design board canvas" });
  await expect(viewport).toBeVisible();
  const camera = async () =>
    demo.evaluate(
      (root) =>
        root.querySelector<HTMLElement>("[data-board-frame]")?.parentElement?.style
          .transform ?? "",
    );
  const viewportBox = await viewport.boundingBox();
  expect(viewportBox).not.toBeNull();
  if (!viewportBox) {
    return;
  }

  const blankX = viewportBox.x + viewportBox.width * 0.5;
  const blankY = viewportBox.y + viewportBox.height - 92;
  const initialCamera = await camera();
  await page.mouse.move(blankX, blankY);
  await page.mouse.wheel(0, 140);
  await expect.poll(camera).not.toBe(initialCamera);

  const pannedByWheel = await camera();
  await page.mouse.move(blankX, blankY);
  await page.mouse.down();
  await page.mouse.move(blankX - 60, blankY + 36, { steps: 4 });
  await page.mouse.up();
  await page.waitForTimeout(80);
  expect(await camera()).toBe(pannedByWheel);

  await page.keyboard.down("Space");
  await page.waitForTimeout(120);
  await page.mouse.move(blankX, blankY);
  await page.mouse.down();
  await page.mouse.move(blankX - 60, blankY + 36, { steps: 4 });
  await page.mouse.up();
  await page.keyboard.up("Space");
  await expect.poll(camera).not.toBe(pannedByWheel);

  const beforePinch = await camera();
  await page.keyboard.down("Control");
  await page.mouse.wheel(0, -180);
  await page.keyboard.up("Control");
  await expect.poll(camera).not.toBe(beforePinch);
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

  await expect(demo.getByRole("navigation", { name: "Layers" })).toHaveCount(0);
  await demo.getByRole("button", { name: "Layers", exact: true }).click();
  const layers = demo.getByRole("navigation", { name: "Layers" });
  await expect(layers).toBeVisible();
  const overviewLayer = layers.getByRole("button", { name: "Dashboard / Overview" });
  await overviewLayer.click();
  await expect(demo.getByRole("spinbutton", { name: "Width", exact: true })).toHaveValue(
    "760",
  );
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
