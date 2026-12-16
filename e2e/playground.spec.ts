import { expect, test } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";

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

const inspector = (page: Page) => page.getByTestId("playground-controls");
const liveUsage = (page: Page) => page.getByTestId("live-usage");
const frame = (page: Page) => page.getByTestId("canvas-frame");

async function selectInCanvas(page: Page, target: Locator) {
  await page.getByRole("button", { name: "Inspect & resize" }).click();
  await target.click();
  await expect(inspector(page).getByRole("button", { name: /^Layer / })).toBeVisible();
}

async function frameWidth(page: Page) {
  return (await frame(page).boundingBox())?.width ?? 0;
}

async function gotoDesktop(page: Page, slug = "action-button") {
  await page.setViewportSize({ width: 1270, height: 715 });
  await gotoPage(page, `/components/${slug}`, { waitUntil: "domcontentloaded" });
}

test.describe("desktop canvas workbench", () => {
  test("edits props, publishes live usage, and resets the whole canvas", async ({
    page,
  }) => {
    const watch = watchBrowser(page);
    await gotoDesktop(page);

    const panel = inspector(page);
    const label = panel.getByRole("textbox", { name: "Label" });
    await label.fill("Approve invoice");
    await expect(
      demoArea(page).getByRole("button", { name: "Approve invoice" }).first(),
    ).toBeVisible();
    await expect(liveUsage(page)).toContainText("Approve invoice");
    await expect(liveUsage(page)).toContainText("Live from canvas");

    await panel.getByRole("button", { name: "Reset", exact: true }).click();
    await expect(label).toHaveValue("");
    await expect(liveUsage(page)).not.toContainText("Approve invoice");
    expectCleanBrowser(watch);
  });

  test("groups props and exposes compact environment controls in the inspector", async ({
    page,
  }) => {
    const watch = watchBrowser(page);
    await gotoDesktop(page);

    const panel = inspector(page);
    const styleControls = page.getByTestId("playground-style-controls");
    await expect(panel.getByRole("button", { name: /^Properties/ })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    await expect(panel.getByRole("button", { name: /^Theme/ })).toHaveCount(0);
    await expect(
      panel.getByRole("button", { name: "Environment", exact: true }),
    ).toHaveAttribute("aria-expanded", "true");
    await expect(
      panel.locator('[data-testid="playground-style-controls"]'),
    ).toBeVisible();
    await expect(styleControls).toBeVisible();
    for (const group of ["Content", "Look", "State", "Layout"]) {
      await expect(panel.getByText(group, { exact: true })).toBeVisible();
    }

    await styleControls.getByRole("button", { name: /^Language:/ }).click();
    await page.getByRole("menuitemradio", { name: "العربية" }).click();
    await expect(demoArea(page)).toHaveAttribute("dir", "rtl");
    await expect(demoArea(page)).toHaveAttribute("lang", "ar");
    await styleControls.getByRole("switch", { name: "Reduce motion" }).click();
    await expect(demoArea(page)).toHaveAttribute("data-motion", "reduced");
    expectCleanBrowser(watch);
  });

  test("pins the preview light or dark without changing the site theme", async ({
    page,
  }) => {
    const watch = watchBrowser(page);
    await gotoDesktop(page);

    const htmlClass = await page.locator("html").getAttribute("class");
    const firstTheme = htmlClass?.includes("dark") ? "light" : "dark";
    const secondTheme = firstTheme === "light" ? "dark" : "light";
    const themeButton = page
      .getByTestId("playground-style-controls")
      .getByRole("button", { name: /theme; switch to/i });
    await themeButton.click();
    await expect(demoArea(page)).toHaveClass(new RegExp(`\\b${firstTheme}\\b`));
    await expect(page.locator("html")).toHaveClass(htmlClass ?? "");

    await themeButton.click();
    await expect(demoArea(page)).toHaveClass(new RegExp(`\\b${secondTheme}\\b`));
    await themeButton.click();
    await expect(demoArea(page)).toHaveClass(new RegExp(`\\b${firstTheme}\\b`));
    expectCleanBrowser(watch);
  });

  test("toggles the skeleton variant and restores the previous example", async ({
    page,
  }) => {
    const watch = watchBrowser(page);
    await gotoDesktop(page, "model-picker");

    const skeletonToggle = page
      .getByTestId("playground-style-controls")
      .getByRole("button", { name: "Toggle skeleton loading" });
    await expect(skeletonToggle).toBeEnabled();
    await expect(skeletonToggle).toHaveAttribute("aria-pressed", "false");

    await skeletonToggle.click();
    await expect(skeletonToggle).toHaveAttribute("aria-pressed", "true");
    await expect(frame(page)).toContainText("Model Picker / Skeleton");
    await expect(demoArea(page).getByRole("status")).toHaveCount(1);

    await skeletonToggle.click();
    await expect(skeletonToggle).toHaveAttribute("aria-pressed", "false");
    await expect(frame(page)).toContainText("Model Picker / Default");
    await expect(demoArea(page).getByRole("status")).toHaveCount(0);
    expectCleanBrowser(watch);
  });

  test("resizes the artboard from the keyboard and restores auto sizing", async ({
    page,
  }) => {
    const watch = watchBrowser(page);
    await gotoDesktop(page);

    const handle = page.getByRole("separator", { name: "Resize frame width" });
    const before = await frameWidth(page);
    await handle.focus();
    await handle.press("ArrowLeft");
    await expect.poll(() => frameWidth(page)).toBe(before - 20);
    await handle.press("ArrowRight");
    await expect.poll(() => frameWidth(page)).toBe(before);
    await handle.press("ArrowRight");
    await expect.poll(() => frameWidth(page)).toBe(before + 20);
    await expect(page.getByTestId("stage-width-readout")).toContainText(
      `${Math.round(before + 20)} ×`,
    );

    await handle.press("Home");
    await expect.poll(() => frameWidth(page)).toBe(before);
    await expect(page.getByRole("button", { name: "Auto", exact: true })).toHaveCount(0);
    expectCleanBrowser(watch);
  });

  test("drags the frame edge in pixels and double-click restores auto", async ({
    page,
  }) => {
    const watch = watchBrowser(page);
    await gotoDesktop(page);

    const handle = page.getByRole("separator", { name: "Resize frame width" });
    await frame(page).hover();
    const before = await frameWidth(page);
    const box = await handle.boundingBox();
    expect(box).not.toBeNull();
    if (!box) {
      return;
    }
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x - 60, y, { steps: 6 });
    await page.mouse.up();

    // The centered artboard grows or shrinks on both sides, so a 60px drag is a 120px width delta.
    await expect.poll(() => frameWidth(page)).toBeLessThan(before - 100);
    await expect(page.getByRole("button", { name: "Auto", exact: true })).toBeVisible();
    await handle.dblclick();
    await expect.poll(() => frameWidth(page)).toBe(before);
    expectCleanBrowser(watch);
  });

  test("uses toolbar presets for frame, surface, guides and zoom", async ({ page }) => {
    const watch = watchBrowser(page);
    await gotoDesktop(page);

    await page.getByRole("button", { name: "Frame viewport size" }).click();
    await page.getByRole("menuitemradio", { name: "Mobile · 360px" }).click();
    await page.keyboard.press("Escape");
    await expect.poll(() => frameWidth(page)).toBe(360);
    await expect(page.getByTestId("stage-width-readout")).toContainText(/^360 ×/);

    await page.getByRole("button", { name: "Frame viewport size" }).click();
    await page.getByRole("menuitemradio", { name: "Auto fit" }).click();
    await page.keyboard.press("Escape");
    await expect.poll(() => frameWidth(page)).not.toBe(360);

    await page.getByRole("button", { name: "Canvas surface and guides" }).click();
    await page.getByRole("menuitemcheckbox", { name: "Rulers" }).click();
    await page.keyboard.press("Escape");
    await expect(page.locator(".pg-ruler-x")).toBeVisible();
    await page.getByRole("button", { name: "Canvas surface and guides" }).click();
    await page.getByRole("menuitemradio", { name: "Line grid" }).click();
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Canvas surface and guides" }).click();
    await expect(page.getByRole("menuitemradio", { name: "Line grid" })).toBeChecked();
    await page.keyboard.press("Escape");

    await page.getByRole("button", { name: "Canvas zoom 100%" }).click();
    await page.getByRole("menuitemradio", { name: "150%" }).click();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("button", { name: "Canvas zoom 150%" })).toBeVisible();
    expectCleanBrowser(watch);
  });

  test("supports canvas keyboard shortcuts without hijacking typing", async ({
    page,
  }) => {
    const watch = watchBrowser(page);
    await gotoDesktop(page);

    await expect(page.getByRole("button", { name: "Interact" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await page.keyboard.press("v");
    await expect(page.getByRole("button", { name: "Inspect & resize" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await page.keyboard.press("h");
    await expect(page.getByRole("button", { name: "Hand pan" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await page.keyboard.press("i");
    await expect(page.getByRole("button", { name: "Interact" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    const label = inspector(page).getByRole("textbox", { name: "Label" });
    await label.click();
    await page.keyboard.press("v");
    await expect(label).toHaveValue("v");
    await expect(page.getByRole("button", { name: "Interact" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    await label.evaluate((input) => input.blur());
    await page.keyboard.press("r");
    await expect(page.locator(".pg-ruler-x")).toBeVisible();
    await page.keyboard.press("r");
    await expect(page.locator(".pg-ruler-x")).toHaveCount(0);
    expectCleanBrowser(watch);
  });

  test("collapses and persists the layers and inspector panels", async ({ page }) => {
    const watch = watchBrowser(page);
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await gotoDesktop(page);

    const layers = page.getByRole("complementary", { name: "Component layers" });
    for (const sidebar of [page.getByTestId("canvas-layers-sidebar"), inspector(page)]) {
      const transition = await sidebar.evaluate((el) => ({
        property: getComputedStyle(el).transitionProperty,
        duration: getComputedStyle(el).transitionDuration,
      }));
      expect(transition.property).toContain("width");
      expect(transition.duration).toContain("0.24s");
    }
    await expect(layers).toBeVisible();
    await page.getByRole("button", { name: "Hide layers panel" }).click();
    await expect(layers).toBeHidden();
    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(page.locator("html")).toHaveAttribute("data-uilab-hydrated", "true");
    await expect(layers).toBeHidden();
    await page.getByRole("button", { name: "Show layers panel" }).click();
    await expect(layers).toBeVisible();

    await page.getByRole("button", { name: "Hide inspector" }).click();
    await expect(inspector(page)).toBeHidden();
    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(page.locator("html")).toHaveAttribute("data-uilab-hydrated", "true");
    await expect(inspector(page)).toBeHidden();
    await page.getByRole("button", { name: "Show inspector" }).click();
    await expect(inspector(page)).toBeVisible();
    expectCleanBrowser(watch);
  });

  test("navigates neighboring components from the layers header", async ({ page }) => {
    const watch = watchBrowser(page);
    await gotoDesktop(page);

    await page.getByRole("button", { name: "Next component: Choice Controls" }).click();
    await expect(page).toHaveURL(/\/components\/choice-controls$/);
    await expect(
      page
        .getByRole("complementary", { name: "Component layers" })
        .getByRole("button", { name: "Switch component" }),
    ).toContainText("Choice Controls");
    expectCleanBrowser(watch);
  });

  test("updates design tokens, persists them, publishes them and resets them", async ({
    page,
  }) => {
    const watch = watchBrowser(page);
    await gotoDesktop(page);

    const styleControls = page.getByTestId("playground-style-controls");
    const radius = styleControls.getByRole("spinbutton", { name: "Corner radius" });
    const radiusValue = () =>
      demoArea(page).evaluate((stage) =>
        getComputedStyle(stage).getPropertyValue("--radius").trim(),
      );

    await styleControls.getByRole("button", { name: "Increase corner radius" }).click();
    await expect(radius).toHaveValue("9");
    await styleControls.getByRole("button", { name: "Decrease corner radius" }).click();
    await expect(radius).toHaveValue("8");

    await radius.fill("99");
    await expect(radius).toHaveValue("24");
    await expect.poll(radiusValue).toBe("1.5rem");
    await radius.fill("-8");
    await expect(radius).toHaveValue("0");
    await expect.poll(radiusValue).toBe("0rem");
    await radius.fill("24");
    await expect.poll(radiusValue).toBe("1.5rem");

    await styleControls.getByRole("button", { name: /^Color:/ }).click();
    const hexInput = page.getByRole("textbox", { name: "Hex color" });
    await expect(hexInput).toBeVisible();
    await hexInput.fill("#ff0000");
    await hexInput.press("Enter");
    await page.keyboard.press("Escape");
    await styleControls.getByRole("button", { name: /^Font:/ }).click();
    await page.getByRole("menuitemradio", { name: "Serif" }).click();
    await expect(liveUsage(page)).toContainText("globals.css tokens");
    await expect(liveUsage(page)).toContainText("--radius: 1.5rem;");
    await expect(liveUsage(page)).toContainText("--brand: #ff0000;");
    await expect(liveUsage(page)).toContainText("Georgia");

    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(page.locator("html")).toHaveAttribute("data-uilab-hydrated", "true");
    await expect.poll(radiusValue).toBe("1.5rem");
    await expect(liveUsage(page)).toContainText("--brand: #ff0000;");

    await inspector(page).getByRole("button", { name: "Reset", exact: true }).click();
    await expect.poll(radiusValue).toBe("0.5rem");
    await expect(liveUsage(page)).not.toContainText("--brand: #ff0000;");
    expectCleanBrowser(watch);
  });

  test("keeps the canvas free of horizontal page overflow", async ({ page }) => {
    const watch = watchBrowser(page);
    await gotoDesktop(page);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(1270);
    expectCleanBrowser(watch);
  });
});

test.describe("layer inspection and resizing", () => {
  test("selects a layer, edits measurements, publishes tweaks and resets them", async ({
    page,
  }) => {
    const watch = watchBrowser(page);
    await gotoDesktop(page);

    const target = demoArea(page).getByRole("button", { name: "Send", exact: true });
    await selectInCanvas(page, target);
    const panel = inspector(page);
    await expect(page.locator('[data-inspect="size-pill"]')).toBeVisible();
    await expect(page.locator("[data-inspect-handle]")).toHaveCount(8);

    const before = (await target.boundingBox())?.width ?? 0;
    await panel.getByRole("textbox", { name: "W" }).fill("140");
    await expect.poll(async () => (await target.boundingBox())?.width ?? 0).toBe(140);
    expect(before).toBeGreaterThan(0);
    await expect(liveUsage(page)).toContainText("Layer tweaks");
    await expect(liveUsage(page)).toContainText("w-[140px]!");

    await panel.getByRole("textbox", { name: "Top" }).fill("12");
    await expect
      .poll(() => target.evaluate((el) => getComputedStyle(el).paddingTop))
      .toBe("12px");
    await expect(liveUsage(page)).toContainText("pt-[12px]!");

    await panel.getByRole("button", { name: "Reset layer overrides" }).click();
    await expect.poll(async () => (await target.boundingBox())?.width ?? 0).toBe(before);
    await expect(liveUsage(page)).not.toContainText("w-[140px]!");
    expectCleanBrowser(watch);
  });

  test("drags resize handles directly on the canvas", async ({ page }) => {
    const watch = watchBrowser(page);
    await gotoDesktop(page);

    const target = demoArea(page).getByRole("button", { name: "Send", exact: true });
    await selectInCanvas(page, target);
    const before = (await target.boundingBox())?.width ?? 0;
    const handle = page.locator('[data-inspect-handle="e"]');
    const box = await handle.boundingBox();
    expect(box).not.toBeNull();
    if (!box) {
      return;
    }
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + 42, box.y + box.height / 2, { steps: 6 });
    await page.mouse.up();
    await expect
      .poll(async () => (await target.boundingBox())?.width ?? 0)
      .toBeGreaterThan(before + 25);

    await inspector(page).getByRole("button", { name: "Reset layer overrides" }).click();
    await expect.poll(async () => (await target.boundingBox())?.width ?? 0).toBe(before);
    expectCleanBrowser(watch);
  });

  test("hides, restores and clears a selected layer", async ({ page }) => {
    const watch = watchBrowser(page);
    await gotoDesktop(page);

    const target = demoArea(page).getByRole("button", { name: "Send", exact: true });
    await selectInCanvas(page, target);
    const panel = inspector(page);
    await panel.getByRole("button", { name: "Hide layer" }).click();
    await expect(target).toBeHidden();
    await panel.getByRole("button", { name: "Show layer" }).click();
    await expect(target).toBeVisible();

    await panel.getByRole("button", { name: "Clear selected layer" }).click();
    await expect(panel.getByRole("button", { name: /^Layer / })).toHaveCount(0);
    await expect(panel.getByRole("button", { name: /^Properties/ })).toBeVisible();
    expectCleanBrowser(watch);
  });

  test("selects layers from the layers tree", async ({ page }) => {
    const watch = watchBrowser(page);
    await gotoDesktop(page);

    const layers = page.getByRole("complementary", { name: "Component layers" });
    const layer = layers.getByRole("button", { name: "Button Send", exact: true });
    await expect(layer).toBeVisible();
    await layer.click();
    await expect(inspector(page).getByRole("button", { name: /^Layer / })).toBeVisible();
    await expect(page.locator('[data-inspect="size-pill"]')).toBeVisible();
    expectCleanBrowser(watch);
  });

  test("keeps text selectable in interact mode", async ({ page }) => {
    const watch = watchBrowser(page);
    await gotoDesktop(page);

    const target = demoArea(page).getByRole("button", { name: "Approve" }).first();
    await target.click();
    await page.keyboard.press("ControlOrMeta+a");
    expect(await page.evaluate(() => window.getSelection()?.toString() ?? "")).not.toBe(
      "",
    );
    expectCleanBrowser(watch);
  });
});

test.describe("stored first-paint state", () => {
  test("applies a stored collapsed inspector before first paint without flashing it", async ({
    page,
  }) => {
    const watch = watchBrowser(page);
    await page.setViewportSize({ width: 1270, height: 715 });
    await page.addInitScript(() => {
      localStorage.setItem("uilab:playground-controls", "closed");
      const poll = () => {
        const panel = document.querySelector('[data-testid="playground-controls"]');
        if (panel) {
          const style = getComputedStyle(panel);
          if (style.visibility !== "hidden" && panel.getBoundingClientRect().width > 0) {
            document.documentElement.dataset.pgPanelFlash = "true";
          }
        }
        requestAnimationFrame(poll);
      };
      requestAnimationFrame(poll);
    });

    await gotoPage(page, "/components/action-button", { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(250);
    const flash = await page.evaluate(
      () => document.documentElement.dataset.pgPanelFlash,
    );
    expect(flash).toBeUndefined();
    await expect(inspector(page)).toBeHidden();
    expectCleanBrowser(watch);
  });

  test("paints a stored playground theme from the first frame", async ({ page }) => {
    const watch = watchBrowser(page);
    await page.setViewportSize({ width: 1270, height: 715 });
    await page.addInitScript(() => {
      localStorage.setItem(
        "uilab:playground-style",
        JSON.stringify({ radius: 24, font: "serif", textScale: 125, hue: 0 }),
      );
      const check = () => {
        const demo = document.querySelector('[data-testid="component-demo"]');
        if (demo) {
          const root = document.documentElement;
          const cs = getComputedStyle(demo);
          const brand = cs.getPropertyValue("--brand");
          const radius = cs.getPropertyValue("--radius").trim();
          const zoom = cs.getPropertyValue("zoom").trim();
          const font = demo.firstElementChild
            ? getComputedStyle(demo.firstElementChild).fontFamily
            : "";
          root.dataset.pgSawDemo = "1";
          root.dataset.pgFrames = String(Number(root.dataset.pgFrames ?? 0) + 1);
          const bad =
            brand.includes("79, 143, 248") ||
            brand.includes("79,143,248") ||
            radius === "0.5rem" ||
            zoom === "1" ||
            zoom === "" ||
            !font.includes("Georgia");
          if (bad) {
            root.dataset.pgBad = String(Number(root.dataset.pgBad ?? 0) + 1);
          }
        }
        requestAnimationFrame(check);
      };
      requestAnimationFrame(check);
    });

    await gotoPage(page, "/components/action-button", { waitUntil: "domcontentloaded" });
    await expect(page.getByTestId("fps")).toHaveText(/^\d+ fps$/);
    await page.waitForTimeout(400);
    const data = await page.evaluate(() => ({
      saw: document.documentElement.dataset.pgSawDemo,
      frames: document.documentElement.dataset.pgFrames,
      bad: document.documentElement.dataset.pgBad,
    }));
    expect(data.saw).toBe("1");
    expect(Number(data.frames)).toBeGreaterThan(3);
    expect(Number(data.bad ?? 0)).toBe(0);
    expectCleanBrowser(watch);
  });
});

test.describe("phone bottom sheet", () => {
  test.use({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });

  test("snaps the sheet, edits props and keeps the stage visible", async ({ page }) => {
    const watch = watchBrowser(page);
    await gotoPage(page, "/components/action-button", { waitUntil: "domcontentloaded" });

    const sheet = inspector(page);
    await expect(sheet).toHaveAttribute("data-snap", "half");
    const demoBox = await demoArea(page).boundingBox();
    const sheetBox = await sheet.boundingBox();
    expect(demoBox).not.toBeNull();
    expect(sheetBox).not.toBeNull();
    expect((demoBox?.y ?? 0) + (demoBox?.height ?? 0)).toBeLessThanOrEqual(
      (sheetBox?.y ?? 0) + 2,
    );

    const label = sheet.getByRole("textbox", { name: "Label" });
    await label.fill("Phone approve");
    await expect(
      demoArea(page).getByRole("button", { name: "Phone approve" }).first(),
    ).toBeVisible();
    await sheet.getByRole("button", { name: "Reset", exact: true }).click();
    await expect(label).toHaveValue("");

    const handle = sheet.getByRole("button", { name: "Controls panel size" });
    await handle.click();
    await expect(sheet).toHaveAttribute("data-snap", "tall");
    await handle.click();
    await expect(sheet).toHaveAttribute("data-snap", "peek");
    await expect(sheet.getByRole("textbox", { name: "Label" })).toBeHidden();
    await handle.click();
    await expect(sheet).toHaveAttribute("data-snap", "half");
    expectCleanBrowser(watch);
  });

  test("migrates legacy stored sheet states without crashing", async ({ page }) => {
    const watch = watchBrowser(page);
    for (const value of ["open", "closed", "half", "tall", "peek", "bogus"]) {
      await page.addInitScript((stored) => {
        localStorage.setItem("uilab:playground-controls", stored);
      }, value);
      await gotoPage(page, "/components/action-button", {
        waitUntil: "domcontentloaded",
      });
      await expect(inspector(page)).toHaveAttribute("data-snap", /^(peek|half|tall)$/);
    }
    expectCleanBrowser(watch);
  });
});

test.describe("phone landscape sheet", () => {
  test.use({
    viewport: { width: 844, height: 390 },
    hasTouch: true,
    isMobile: true,
  });

  test("docks the inspector beside the canvas without covering the demo", async ({
    page,
  }) => {
    const watch = watchBrowser(page);
    await gotoPage(page, "/components/action-button", { waitUntil: "domcontentloaded" });

    const sheet = inspector(page);
    const sheetBox = await sheet.boundingBox();
    const demoBox = await demoArea(page).boundingBox();
    expect(sheetBox?.width).toBe(344);
    expect(demoBox).not.toBeNull();
    expect(sheetBox).not.toBeNull();
    expect((demoBox?.x ?? 0) + (demoBox?.width ?? 0)).toBeLessThanOrEqual(
      (sheetBox?.x ?? 0) + 2,
    );
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(844);
    expectCleanBrowser(watch);
  });
});
