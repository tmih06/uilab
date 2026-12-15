import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

/** The usage snippet block; the theme-tokens block follows it in the tab. */
const usageSnippet = (page: Page) => page.locator("#playground pre").first();
/** The theme-tokens block in the Usage tab (it carries the `--radius` lines). */
const themeTokensBlock = (page: Page) =>
  page.locator("#playground pre", { hasText: "--radius:" });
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

test("prop controls update the demo in place, and Reset all restores it", async ({
  page,
}) => {
  const watch = watchBrowser(page);
  await gotoPage(page, "/components/field", { waitUntil: "domcontentloaded" });
  await expect(demoArea(page).getByText("Agent name")).toBeVisible();
  const panel = page.getByTestId("playground-controls");

  // Field groups its controls: text on Content, the switch on State.
  await panel.getByRole("textbox", { name: "Label" }).fill("Playground name");
  await expect(demoArea(page).getByText("Playground name")).toBeVisible();

  await panel.getByRole("tab", { name: "Usage", exact: true }).click();
  await expect(usageSnippet(page)).toContainText('label="Playground name"');

  await panel.getByRole("tab", { name: "State", exact: true }).click();
  await panel.getByRole("switch", { name: "Disabled" }).click();
  await expect(
    demoArea(page).getByRole("textbox", { name: "Playground name" }),
  ).toBeDisabled();

  await panel.getByRole("button", { name: "Reset all" }).click();
  await expect(demoArea(page).getByText("Agent name")).toBeVisible();
  await expect(panel.getByRole("switch", { name: "Disabled" })).not.toBeChecked();
  expectCleanBrowser(watch);
});

test("the stage width handle resizes the stage by keyboard", async ({ page }) => {
  const watch = watchBrowser(page);
  await gotoPage(page, "/components/field", { waitUntil: "domcontentloaded" });
  await expect(page.getByTestId("fps")).toHaveText(/^\d+ fps$/);

  const handle = page.getByRole("separator", { name: "Resize stage" });
  const panelWidth = () =>
    demoArea(page).evaluate((stage) => stage.getBoundingClientRect().width);
  const full = await panelWidth();

  await handle.focus();
  await handle.press("ArrowLeft");
  await expect(handle).toHaveAttribute("aria-valuenow", "95");
  expect(await panelWidth()).toBeLessThan(full ?? 0);

  await handle.press("ArrowRight");
  await expect(handle).toHaveAttribute("aria-valuenow", "100");
  expectCleanBrowser(watch);
});

test("dragging the stage handle follows the pointer, shows its width, and narrows the field", async ({
  page,
}) => {
  const watch = watchBrowser(page);
  await page.setViewportSize({ width: 1270, height: 715 });
  await gotoPage(page, "/components/field", { waitUntil: "domcontentloaded" });
  await expect(page.getByTestId("fps")).toHaveText(/^\d+ fps$/);

  const handle = page.getByRole("separator", { name: "Resize stage" });
  const input = demoArea(page).getByRole("textbox", { name: "Agent name" });
  const beforeBox = await handle.boundingBox();
  const beforeInput = await input.boundingBox();
  expect(beforeBox).toBeTruthy();
  expect(beforeInput?.width ?? 0).toBeGreaterThanOrEqual(370);

  const cx = beforeBox!.x + beforeBox!.width / 2;
  const cy = beforeBox!.y + beforeBox!.height / 2;
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  await page.mouse.move(cx - 320, cy, { steps: 12 });
  // The live readout rides along while dragging.
  await expect(page.getByTestId("stage-width-readout")).toBeVisible();
  await expect(page.getByTestId("stage-width-readout")).toContainText(/px · \d+%/);
  await page.mouse.up();

  const afterBox = await handle.boundingBox();
  expect(afterBox?.x ?? 0).toBeLessThan((beforeBox?.x ?? 0) - 100);
  const now = Number(await handle.getAttribute("aria-valuenow"));
  expect(now).toBeLessThan(50);
  // The readout stays up while narrowed, and the field really compresses.
  await expect(page.getByTestId("stage-width-readout")).toBeVisible();
  await expect
    .poll(async () => Math.round((await input.boundingBox())?.width ?? 999))
    .toBeLessThan(384);
  expectCleanBrowser(watch);
});

test("theme and language come from the Preview controls", async ({ page }) => {
  const watch = watchBrowser(page);
  await gotoPage(page, "/components/stat-grid", { waitUntil: "domcontentloaded" });
  await expect(page.getByTestId("fps")).toHaveText(/^\d+ fps$/);

  const shell = page.locator("#playground > div");
  // stat-grid has no prop groups, so Theme is the default tab now.
  await page
    .getByTestId("playground-controls")
    .getByRole("tab", { name: "Preview", exact: true })
    .click();
  await page.getByRole("radio", { name: "Dark", exact: true }).click();
  await expect(shell).toHaveClass(/dark/);
  await page.getByRole("radio", { name: "System", exact: true }).first().click();
  await expect(shell).not.toHaveClass(/dark|light/);

  await page.getByRole("radio", { name: "العربية" }).click();
  await expect(demoArea(page)).toHaveAttribute("dir", "rtl");
  await page.getByRole("radio", { name: "English" }).click();
  await expect(demoArea(page)).toHaveAttribute("dir", "ltr");
  expectCleanBrowser(watch);
});

for (const height of [715, 1080]) {
  test(`the playground fits the ${height}px viewport with the demo on screen`, async ({
    page,
  }) => {
    const watch = watchBrowser(page);
    await page.setViewportSize({ width: 1270, height });
    await gotoPage(page, "/components/action-button", { waitUntil: "domcontentloaded" });
    await expect(page.getByTestId("fps")).toHaveText(/^\d+ fps$/);

    const box = await page.evaluate(() => {
      const playground = document
        .querySelector("#playground > div")
        ?.getBoundingClientRect();
      const demo = document
        .querySelector('[data-testid="component-demo"]')
        ?.getBoundingClientRect();
      return {
        bottom: playground?.bottom,
        demoTop: demo?.top,
        demoBottom: demo?.bottom,
      };
    });
    expect(box.bottom ?? Infinity).toBeLessThanOrEqual(height);
    expect(box.demoTop ?? Infinity).toBeGreaterThanOrEqual(0);
    expect(box.demoBottom ?? Infinity).toBeLessThanOrEqual(height);
    expectCleanBrowser(watch);
  });
}

test("Home and End take the stage handle to its narrowest and widest", async ({
  page,
}) => {
  const watch = watchBrowser(page);
  await gotoPage(page, "/components/field", { waitUntil: "domcontentloaded" });
  const handle = page.getByRole("separator", { name: "Resize stage" });
  await handle.focus();
  await handle.press("Home");
  await expect(handle).toHaveAttribute("aria-valuenow", "20");
  await handle.press("End");
  await expect(handle).toHaveAttribute("aria-valuenow", "100");
  expectCleanBrowser(watch);
});

test("the controls panel collapses, the demo area grows, and the choice is remembered", async ({
  page,
}) => {
  const watch = watchBrowser(page);
  await page.setViewportSize({ width: 1270, height: 715 });
  await gotoPage(page, "/components/action-button", { waitUntil: "domcontentloaded" });
  await expect(page.getByTestId("fps")).toHaveText(/^\d+ fps$/);

  const panel = page.getByTestId("playground-controls");
  const demoWidth = () =>
    demoArea(page).evaluate((stage) => stage.getBoundingClientRect().width);
  await expect(panel).toBeVisible();
  // Reset all sits in the panel header row, inside the floating panel.
  const contained = await page.evaluate(() => {
    const box = document
      .querySelector('[data-testid="playground-controls"]')
      ?.getBoundingClientRect();
    const reset = [...document.querySelectorAll("button")]
      .find((b) => b.textContent?.trim() === "Reset all")
      ?.getBoundingClientRect();
    return !!box && !!reset && reset.bottom <= box.bottom && reset.top >= box.top;
  });
  expect(contained).toBe(true);
  const openWidth = await demoWidth();

  await page.getByRole("button", { name: "Hide controls" }).click();
  await expect(panel).toBeHidden();
  expect(await demoWidth()).toBeGreaterThan(openWidth);
  expect(
    await page.evaluate(() => localStorage.getItem("uilab:playground-controls")),
  ).toBe("closed");

  await page.getByRole("button", { name: "Show controls" }).click();
  await expect(panel).toBeVisible();

  await page.getByRole("button", { name: "Hide controls" }).click();
  await gotoPage(page, "/components/action-button", { waitUntil: "domcontentloaded" });
  await expect(panel).toBeHidden();
  expectCleanBrowser(watch);
});

test("at 1270px the stage card spans over 1000px with the panel open", async ({
  page,
}) => {
  const watch = watchBrowser(page);
  await page.setViewportSize({ width: 1270, height: 715 });
  await gotoPage(page, "/components/action-button", { waitUntil: "domcontentloaded" });
  await expect(page.getByTestId("fps")).toHaveText(/^\d+ fps$/);
  const cardWidth = await demoArea(page).evaluate(
    (stage) => stage.parentElement?.parentElement?.getBoundingClientRect().width,
  );
  expect(cardWidth ?? 0).toBeGreaterThan(1000);
  expectCleanBrowser(watch);
});

test("the component heading sits below the first section, not inside it", async ({
  page,
}) => {
  const watch = watchBrowser(page);
  await page.setViewportSize({ width: 1270, height: 715 });
  await gotoPage(page, "/components/action-button", { waitUntil: "domcontentloaded" });
  await expect(page.getByTestId("fps")).toHaveText(/^\d+ fps$/);
  await expect(page.locator("#playground h1")).toHaveCount(0);
  const box = await page.evaluate(() => {
    const playground = document
      .querySelector("#playground > div")
      ?.getBoundingClientRect();
    const heading = document.querySelector("h1")?.getBoundingClientRect();
    return { playgroundBottom: playground?.bottom, headingTop: heading?.top };
  });
  expect(box.headingTop ?? 0).toBeGreaterThanOrEqual(box.playgroundBottom ?? Infinity);
  await page.getByRole("heading", { name: "Action Button" }).scrollIntoViewIfNeeded();
  await expect(page.getByRole("heading", { name: "Action Button" })).toBeVisible();
  expectCleanBrowser(watch);
});

test("the components list lives in the second section, not the first", async ({
  page,
}) => {
  const watch = watchBrowser(page);
  await page.setViewportSize({ width: 1270, height: 715 });
  await gotoPage(page, "/components/action-button", { waitUntil: "domcontentloaded" });
  await expect(page.getByTestId("fps")).toHaveText(/^\d+ fps$/);
  await expect(
    page.locator("#playground").getByRole("link", { name: "Field", exact: true }),
  ).toHaveCount(0);

  const link = page.getByRole("link", { name: "Field", exact: true });
  await link.scrollIntoViewIfNeeded();
  await expect(link).toBeVisible();
  const box = await page.evaluate(() => {
    const playground = document
      .querySelector("#playground > div")
      ?.getBoundingClientRect();
    const field = [...document.querySelectorAll("a")]
      .find((a) => a.textContent?.trim() === "Field")
      ?.getBoundingClientRect();
    return { playgroundBottom: playground?.bottom, linkTop: field?.top };
  });
  expect(box.linkTop ?? 0).toBeGreaterThanOrEqual((box.playgroundBottom ?? 0) - 8);
  expectCleanBrowser(watch);
});

test("other docs pages keep their normal sidebar layout", async ({ page }) => {
  const watch = watchBrowser(page);
  await page.setViewportSize({ width: 1270, height: 715 });
  await gotoPage(page, "/docs/installation", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("link", { name: "Field", exact: true })).toBeVisible();
  expectCleanBrowser(watch);
});

test("tabs group the controls, keep a fixed panel height, and remember the choice", async ({
  page,
}) => {
  const watch = watchBrowser(page);
  await page.setViewportSize({ width: 1270, height: 715 });
  await gotoPage(page, "/components/action-button", { waitUntil: "domcontentloaded" });
  await expect(page.getByTestId("fps")).toHaveText(/^\d+ fps$/);
  const panel = page.getByTestId("playground-controls");

  await expect(panel.getByText("Action Button")).toBeVisible();
  for (const name of ["Content", "Look", "State", "Preview", "Theme", "Size", "Usage"]) {
    await expect(panel.getByRole("tab", { name, exact: true })).toBeVisible();
  }
  const contentTab = panel.getByRole("tab", { name: "Content", exact: true });
  await expect(contentTab).toHaveAttribute("aria-selected", "true");
  const panelBox = await panel.boundingBox();
  const openHeight = panelBox?.height ?? 0;
  expect(openHeight).toBeGreaterThan(0);

  // The Usage tab carries the snippet and its copy button.
  await panel.getByRole("tab", { name: "Usage", exact: true }).click();
  await expect(usageSnippet(page)).toContainText("<Button");
  await expect(panel.getByRole("button", { name: "Copy usage" })).toBeVisible();
  // Reset all stays in the header row on every tab.
  await expect(panel.getByRole("button", { name: "Reset all" })).toBeVisible();
  // Controls of other tabs are not reachable while Usage shows.
  await expect(panel.getByRole("switch", { name: "Loading" })).toBeHidden();

  await panel.getByRole("tab", { name: "Preview", exact: true }).click();
  await expect(panel.getByRole("radio", { name: "English" })).toBeVisible();

  // The panel does not change size when switching tabs.
  expect((await panel.boundingBox())?.height).toBe(openHeight);

  // Arrow keys move and select; Home/End jump to the first/last tab.
  // Tab order is groups, Preview, Theme, Size, Usage.
  const usageTab = panel.getByRole("tab", { name: "Usage", exact: true });
  await usageTab.focus();
  await usageTab.press("ArrowLeft");
  await expect(panel.getByRole("tab", { name: "Size", exact: true })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await panel.getByRole("tab", { name: "Size", exact: true }).press("ArrowLeft");
  await expect(panel.getByRole("tab", { name: "Theme", exact: true })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await panel.getByRole("tab", { name: "Theme", exact: true }).press("ArrowLeft");
  await expect(panel.getByRole("tab", { name: "Preview", exact: true })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await panel.getByRole("tab", { name: "Preview", exact: true }).press("End");
  await expect(usageTab).toHaveAttribute("aria-selected", "true");
  await usageTab.press("Home");
  await expect(contentTab).toHaveAttribute("aria-selected", "true");

  // The choice persists across reloads…
  await panel.getByRole("tab", { name: "State", exact: true }).click();
  expect(await page.evaluate(() => localStorage.getItem("uilab:playground-tab"))).toBe(
    "state",
  );
  await gotoPage(page, "/components/action-button", { waitUntil: "domcontentloaded" });
  await expect(panel.getByRole("tab", { name: "State", exact: true })).toHaveAttribute(
    "aria-selected",
    "true",
  );

  // …and across components where the tab exists, else it falls back.
  await gotoPage(page, "/components/text-morph", { waitUntil: "domcontentloaded" });
  await expect(
    panel.getByRole("tab", { name: "Component", exact: true }),
  ).toHaveAttribute("aria-selected", "true");
  expectCleanBrowser(watch);
});

test("no tab scrolls inside the panel at 1270x715, whatever the component", async ({
  page,
}) => {
  const watch = watchBrowser(page);
  await page.setViewportSize({ width: 1270, height: 715 });
  const panel = page.getByTestId("playground-controls");
  for (const slug of ["action-button", "field", "text-field", "surface", "status-pill"]) {
    await gotoPage(page, `/components/${slug}`, { waitUntil: "domcontentloaded" });
    await expect(page.getByTestId("fps")).toHaveText(/^\d+ fps$/);
    const tabs = await panel.getByRole("tab").allTextContents();
    for (const name of tabs) {
      await panel.getByRole("tab", { name: name.trim(), exact: true }).click();
      const overflow = await page.evaluate(() => {
        const selected = document.querySelector(
          '[data-testid="playground-controls"] .pg-tabpanels [data-selected]',
        );
        return selected ? selected.scrollHeight - selected.clientHeight : 9999;
      });
      expect(overflow, `${slug} tab ${name.trim()}`).toBeLessThanOrEqual(1);
    }
  }
  expectCleanBrowser(watch);
});

test("there is no stage dock, and Reset all restores the stage width", async ({
  page,
}) => {
  const watch = watchBrowser(page);
  await page.setViewportSize({ width: 1024, height: 768 });
  await gotoPage(page, "/components/action-button", { waitUntil: "domcontentloaded" });
  await expect(page.getByTestId("fps")).toHaveText(/^\d+ fps$/);
  const panel = page.getByTestId("playground-controls");
  await expect(panel).toBeVisible();

  // The bottom dock pill is gone: no Dots/Plain radios, stage-width slider,
  // preview-theme toggle or dock Reset. The dot board is always on.
  await expect(page.getByRole("radio", { name: "Plain", exact: true })).toHaveCount(0);
  await expect(page.getByRole("radio", { name: "Dots", exact: true })).toHaveCount(0);
  await expect(page.getByRole("slider", { name: "Stage width" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Toggle preview theme" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Reset", exact: true })).toHaveCount(0);
  await expect(
    demoArea(page).evaluate(
      (stage) => stage.parentElement?.parentElement?.querySelector(".dot-board") !== null,
    ),
  ).resolves.toBe(true);

  // The separator is the only stage-width control; Reset all restores 100.
  const handle = page.getByRole("separator", { name: "Resize stage" });
  await handle.focus();
  await handle.press("Home");
  await expect(handle).toHaveAttribute("aria-valuenow", "20");
  await panel.getByRole("button", { name: "Reset all" }).click();
  await expect(handle).toHaveAttribute("aria-valuenow", "100");
  expectCleanBrowser(watch);
});

test("a stored collapsed panel and tab apply before first paint, with no flash", async ({
  page,
}) => {
  const watch = watchBrowser(page);
  await page.setViewportSize({ width: 1270, height: 715 });
  await page.addInitScript(() => {
    localStorage.setItem("uilab:playground-controls", "closed");
    localStorage.setItem("uilab:playground-tab", "usage");
    const poll = () => {
      const root = document.documentElement;
      const panel = document.querySelector('[data-testid="playground-controls"]');
      if (panel) {
        const style = getComputedStyle(panel);
        if (style.visibility !== "hidden" && panel.getBoundingClientRect().width > 0) {
          root.dataset.pgPanelFlash = "true";
        }
      }
      const panels = document.querySelector(".pg-tabpanels");
      if (
        !root.dataset.uilabHydrated &&
        panels &&
        getComputedStyle(panels).visibility !== "hidden"
      ) {
        root.dataset.pgTabFlash = "true";
      }
      requestAnimationFrame(poll);
    };
    requestAnimationFrame(poll);
  });
  await gotoPage(page, "/components/action-button", { waitUntil: "domcontentloaded" });
  await expect(page.getByTestId("fps")).toHaveText(/^\d+ fps$/);
  await page.waitForTimeout(300);

  const flashes = await page.evaluate(() => ({
    panel: document.documentElement.dataset.pgPanelFlash,
    tab: document.documentElement.dataset.pgTabFlash,
  }));
  expect(flashes.panel).toBeUndefined();
  expect(flashes.tab).toBeUndefined();

  const panel = page.getByTestId("playground-controls");
  await expect(panel).toBeHidden();
  await page.getByRole("button", { name: "Show controls" }).click();
  await expect(panel).toBeVisible();
  await expect(panel.getByRole("tab", { name: "Usage", exact: true })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await expect(usageSnippet(page)).toBeVisible();
  expectCleanBrowser(watch);
});

test("panel fields sit on a different fill than the canvas in both themes, with no card behind the controls, and the column hugs the tallest tab", async ({
  page,
}) => {
  const watch = watchBrowser(page);
  await page.setViewportSize({ width: 1270, height: 715 });
  await gotoPage(page, "/components/action-button", { waitUntil: "domcontentloaded" });
  await expect(page.getByTestId("fps")).toHaveText(/^\d+ fps$/);
  const panel = page.getByTestId("playground-controls");

  // Trimmed to the tallest tab (Theme/Usage now), still inside the
  // first section at this height (its bottom is asserted elsewhere).
  const box = await panel.boundingBox();
  expect(box?.height ?? 9999).toBeLessThan(620);
  expect(box?.height ?? 0).toBeGreaterThan(300);

  const fills = () =>
    panel.evaluate((root) => {
      // The canvas is the stage panel behind the demo.
      const stagePanel = document.querySelector('[data-testid="component-demo"]')
        ?.parentElement?.parentElement;
      const inner = root.firstElementChild;
      const dots = document.querySelector(".pg-dots-fade");
      const input = root.querySelector('input[type="text"], input:not([type])');
      const select = root.querySelector('[data-slot="select-trigger"]');
      return {
        canvas: stagePanel ? getComputedStyle(stagePanel).backgroundColor : null,
        // No card: the controls wrapper itself stays transparent, unshadowed.
        card: inner ? getComputedStyle(inner).backgroundColor : null,
        cardShadow: inner ? getComputedStyle(inner).boxShadow : null,
        dotsMask: dots ? getComputedStyle(dots).maskImage : null,
        input: input ? getComputedStyle(input).backgroundColor : null,
        select: select ? getComputedStyle(select).backgroundColor : null,
      };
    });

  // Dark is the prerendered default.
  const dark = await fills();
  expect(dark.input).toBeTruthy();
  expect(dark.input).not.toBe(dark.canvas);
  expect(dark.select).toBeTruthy();
  expect(dark.select).not.toBe(dark.canvas);
  expect(dark.card).toBe("rgba(0, 0, 0, 0)");
  expect(dark.cardShadow).toBe("none");
  // The dot board fades out under the open controls column.
  expect(dark.dotsMask).toContain("linear-gradient");

  await page.getByRole("button", { name: "Toggle color theme" }).first().click();
  await expect.poll(async () => (await fills()).canvas).toBe("rgb(255, 255, 255)");
  const light = await fills();
  expect(light.input).not.toBe(light.canvas);
  expect(light.select).not.toBe(light.canvas);
  expect(light.card).toBe("rgba(0, 0, 0, 0)");
  expect(light.cardShadow).toBe("none");
  expectCleanBrowser(watch);
});

test("theme tab says when radius and brand change nothing on this demo", async ({
  page,
}) => {
  const watch = watchBrowser(page);
  await page.setViewportSize({ width: 1270, height: 715 });
  await gotoPage(page, "/components/action-button", { waitUntil: "domcontentloaded" });
  await expect(page.getByTestId("fps")).toHaveText(/^\d+ fps$/);
  const panel = page.getByTestId("playground-controls");
  await panel.getByRole("tab", { name: "Theme", exact: true }).click();
  await expect(panel.getByText(/change anything here/)).toBeVisible();
  expectCleanBrowser(watch);
});

test("style choices tune the demo stage only, persist, and reset", async ({ page }) => {
  const watch = watchBrowser(page);
  await page.setViewportSize({ width: 1270, height: 715 });
  await gotoPage(page, "/components/surface", { waitUntil: "domcontentloaded" });
  await expect(page.getByTestId("fps")).toHaveText(/^\d+ fps$/);
  const panel = page.getByTestId("playground-controls");

  const stage = () =>
    page.evaluate(() => {
      const demo = document.querySelector('[data-testid="component-demo"]');
      const card = demo?.querySelector('[class*="rounded-2xl"]');
      const controls = document.querySelector('[data-testid="playground-controls"]');
      const heading = controls?.querySelector("p");
      return {
        radius: card ? getComputedStyle(card).borderRadius : null,
        font: demo?.firstElementChild
          ? getComputedStyle(demo.firstElementChild).fontFamily
          : null,
        brand: demo ? getComputedStyle(demo).getPropertyValue("--brand").trim() : null,
        panelBrand: controls
          ? getComputedStyle(controls).getPropertyValue("--brand").trim()
          : null,
        panelFont: heading ? getComputedStyle(heading).fontFamily : null,
        zoom: demo ? getComputedStyle(demo).getPropertyValue("zoom") : null,
      };
    });

  // Defaults reproduce the site tokens on the demo.
  const initial = await stage();
  expect(initial.radius).toBe("16px");
  expect(initial.font).toContain("Geist Variable");

  await panel.getByRole("tab", { name: "Theme", exact: true }).click();

  // Square corners: the 2xl radius follows --radius down to 8px.
  const radiusSlider = panel.getByRole("slider", { name: "Corner radius" });
  await radiusSlider.focus();
  await radiusSlider.press("Home");
  await expect.poll(async () => (await stage()).radius).toBe("8px");

  // Serif reaches the demo text only, not the panel beside it.
  await panel.getByRole("radio", { name: "Serif", exact: true }).click();
  await expect.poll(async () => (await stage()).font).toContain("Georgia");
  expect((await stage()).panelFont).not.toContain("Georgia");

  // A brand preset reaches the demo's --brand, never the panel's.
  // (Chrome serializes the computed custom property as rgb(), so compare
  // against the values captured before the click.)
  await panel.getByRole("radio", { name: "Green", exact: true }).click();
  await expect.poll(async () => (await stage()).brand).not.toBe(initial.brand);
  expect((await stage()).panelBrand).toBe(initial.panelBrand);
  // Surface is neutral: the tab says so instead of letting Hue look broken.
  await expect(panel.getByText("Nothing here uses the brand color.")).toBeVisible();

  // Text size scales the demo (zoom), not the panel.
  const textSlider = panel.getByRole("slider", { name: "Text size" });
  await textSlider.focus();
  await textSlider.press("End");
  await expect.poll(async () => (await stage()).zoom).toBe("1.25");

  // The choice persists across reloads (applied before paint too).
  expect(
    await page.evaluate(() => localStorage.getItem("uilab:playground-style")),
  ).toContain('"radius":0');
  await gotoPage(page, "/components/surface", { waitUntil: "domcontentloaded" });
  await expect.poll(async () => (await stage()).radius).toBe("8px");
  await expect.poll(async () => (await stage()).font).toContain("Georgia");

  // Reset style restores the site defaults on the demo.
  await panel.getByRole("tab", { name: "Theme", exact: true }).click();
  await panel.getByRole("button", { name: "Reset style" }).click();
  await expect.poll(async () => (await stage()).radius).toBe("16px");
  expect((await stage()).font).toContain("Geist Variable");

  // Reset all covers the style too.
  const radiusAgain = panel.getByRole("slider", { name: "Corner radius" });
  await radiusAgain.focus();
  await radiusAgain.press("End");
  await expect.poll(async () => (await stage()).radius).toBe("32px");
  await panel.getByRole("button", { name: "Reset all" }).click();
  await expect.poll(async () => (await stage()).radius).toBe("16px");

  // The Usage tab carries the token block for the current style.
  await panel.getByRole("tab", { name: "Usage", exact: true }).click();
  await expect(page.locator("#playground pre").last()).toContainText("--radius:");
  await expect(page.locator("#playground pre").last()).toContainText("--brand:");
  await expect(panel.getByRole("button", { name: "Copy theme tokens" })).toBeVisible();
  expectCleanBrowser(watch);
});

test("theme tokens are one declaration per line and never clip sideways", async ({
  page,
}) => {
  const watch = watchBrowser(page);
  await page.setViewportSize({ width: 1270, height: 715 });
  await gotoPage(page, "/components/action-button", { waitUntil: "domcontentloaded" });
  await expect(page.getByTestId("fps")).toHaveText(/^\d+ fps$/);
  const panel = page.getByTestId("playground-controls");

  // Mono carries the longest single declaration (the font stack).
  await panel.getByRole("tab", { name: "Theme", exact: true }).click();
  await panel.getByRole("radio", { name: "Mono", exact: true }).click();
  await panel.getByRole("tab", { name: "Usage", exact: true }).click();

  const tokens = themeTokensBlock(page);
  await expect(tokens).toBeVisible();
  const lines = ((await tokens.textContent()) ?? "").split("\n");
  for (const line of lines) {
    if (line.includes(";")) {
      expect(line).toMatch(/^ {2}[^;]+;$/);
    }
  }
  expect(lines).toContain("  --radius: 0.5rem;");
  expect(lines).toContain("  --radius-2xl: 1rem;");

  // Every snippet block fits its own width: wrapped, never cut off.
  const fits = () =>
    page
      .locator("#playground pre")
      .evaluateAll((blocks) =>
        blocks.every((block) => block.scrollWidth <= block.clientWidth + 1),
      );
  await expect.poll(fits).toBe(true);

  // Same at phone width, inside the bottom sheet.
  await page.setViewportSize({ width: 360, height: 740 });
  await tokens.scrollIntoViewIfNeeded();
  await expect.poll(fits).toBe(true);
  const box = await tokens.boundingBox();
  expect(box?.x ?? 9999).toBeGreaterThanOrEqual(0);
  expect((box?.x ?? 0) + (box?.width ?? 9999)).toBeLessThanOrEqual(360);
  expectCleanBrowser(watch);
});

test("a stored theme paints from the first frame on the built preview", async ({
  page,
}) => {
  const watch = watchBrowser(page);
  await page.setViewportSize({ width: 1270, height: 715 });
  // Stored non-default theme, including hue 0 (red), extreme radius and
  // zoom: no painted frame may show the site defaults instead.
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
  await page.waitForTimeout(1500);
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

test("the tab bar stays on one row at desktop, narrow lg and 360px", async ({ page }) => {
  const watch = watchBrowser(page);
  for (const viewport of [
    { width: 1270, height: 715 },
    { width: 1024, height: 768 },
    { width: 360, height: 740 },
  ]) {
    await page.setViewportSize(viewport);
    await gotoPage(page, "/components/action-button", { waitUntil: "domcontentloaded" });
    await expect(page.getByTestId("fps")).toHaveText(/^\d+ fps$/);
    const panel = page.getByTestId("playground-controls");
    const layout = await panel.evaluate((root) => {
      const tabs = [...root.querySelectorAll('[role="tab"]')];
      const tops = tabs.map((tab) => Math.round(tab.getBoundingClientRect().top));
      const widths = tabs.map((tab) => tab.getBoundingClientRect().width);
      const list = root.querySelector('[role="tablist"]');
      const active = tabs.find((tab) => tab.hasAttribute("data-selected"));
      const icon = active?.querySelector("svg")?.getBoundingClientRect();
      const label = active?.querySelector(".pg-tab-label")?.getBoundingClientRect();
      return {
        oneRow: tops.every((top) => top === tops[0]),
        listOverflow: list ? list.scrollWidth - list.clientWidth : 9999,
        // The active tab shows its label, so it is wider than the rest.
        widest: Math.max(...widths),
        narrowest: Math.min(...widths),
        // Icon and label share one row inside the fixed-height tab.
        centerDelta:
          icon && label
            ? Math.abs(icon.top + icon.height / 2 - (label.top + label.height / 2))
            : 9999,
      };
    });
    expect(layout.oneRow, `${viewport.width}px tabs on one row`).toBe(true);
    expect(layout.listOverflow, `${viewport.width}px tab list fits`).toBeLessThanOrEqual(
      1,
    );
    expect(layout.widest, `${viewport.width}px active tab labelled`).toBeGreaterThan(
      layout.narrowest + 10,
    );
    expect(
      layout.centerDelta,
      `${viewport.width}px icon/label one row`,
    ).toBeLessThanOrEqual(2.5);
  }
  expectCleanBrowser(watch);
});

test("at 360px the stage stacks above the controls with no sideways scroll", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await gotoPage(page, "/components/field", { waitUntil: "domcontentloaded" });
  await expect(page.getByTestId("fps")).toHaveText(/^\d+ fps$/);

  const layout = await page.evaluate(() => {
    const stage = document.querySelector('[data-testid="component-demo"]');
    const panel = stage?.parentElement?.parentElement;
    const controls = document.querySelector('[data-testid="playground-controls"]');
    return {
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
      panelBottom: panel?.getBoundingClientRect().bottom,
      controlsTop: controls?.getBoundingClientRect().top,
      controlsWidth: controls?.getBoundingClientRect().width,
    };
  });
  expect(layout.scrollWidth).toBeLessThanOrEqual(layout.innerWidth);
  expect(layout.controlsTop ?? 0).toBeGreaterThanOrEqual((layout.panelBottom ?? 0) - 8);
  expect(layout.controlsWidth ?? 0).toBeLessThanOrEqual(360);

  const panel = page.getByTestId("playground-controls");
  const tabsFit = await panel.evaluate((root) => {
    const box = root.getBoundingClientRect();
    return [...root.querySelectorAll('[role="tab"]')].every((tab) => {
      const rect = tab.getBoundingClientRect();
      return rect.right <= box.right + 1 && rect.left >= box.left - 1;
    });
  });
  expect(tabsFit).toBe(true);
  await panel.getByRole("tab", { name: "Usage", exact: true }).click();
  await expect(usageSnippet(page)).toBeVisible();
});

test("at 360px the controls sit on the inset step and fields read against it in both themes", async ({
  page,
}) => {
  const watch = watchBrowser(page);
  await page.setViewportSize({ width: 360, height: 740 });
  await gotoPage(page, "/components/action-button", { waitUntil: "domcontentloaded" });
  await expect(page.getByTestId("fps")).toHaveText(/^\d+ fps$/);
  const panel = page.getByTestId("playground-controls");

  const fills = () =>
    panel.evaluate((root) => {
      const input = root.querySelector('input[type="text"], input:not([type])');
      const select = root.querySelector('[data-slot="select-trigger"]');
      const reset = [...root.querySelectorAll("button")].find((button) =>
        button.textContent?.includes("Reset all"),
      );
      return {
        behind: getComputedStyle(root).backgroundColor,
        input: input ? getComputedStyle(input).backgroundColor : null,
        select: select ? getComputedStyle(select).backgroundColor : null,
        reset: reset ? getComputedStyle(reset).backgroundColor : null,
      };
    });

  // Dark is the prerendered default: behind the controls is the inset
  // step, not the shell surface the raised fills nearly matched.
  const dark = await fills();
  expect(dark.behind).toBe("rgb(25, 25, 25)");
  expect(dark.input).toBeTruthy();
  expect(dark.input).not.toBe(dark.behind);
  expect(dark.select).toBeTruthy();
  expect(dark.select).not.toBe(dark.behind);
  expect(dark.reset).toBeTruthy();
  expect(dark.reset).not.toBe(dark.behind);

  await page.getByRole("button", { name: "Toggle color theme" }).first().click();
  await expect.poll(async () => (await fills()).behind).toBe("rgb(255, 255, 255)");
  const light = await fills();
  expect(light.input).not.toBe(light.behind);
  expect(light.select).not.toBe(light.behind);
  expect(light.reset).not.toBe(light.behind);
  expectCleanBrowser(watch);
});

test("the dot fade lifts only after the controls finish sliding away", async ({
  page,
}) => {
  const watch = watchBrowser(page);
  await page.setViewportSize({ width: 1270, height: 715 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await gotoPage(page, "/components/action-button", { waitUntil: "domcontentloaded" });
  await expect(page.getByTestId("fps")).toHaveText(/^\d+ fps$/);

  const faded = () =>
    page.evaluate(() =>
      document.querySelector(".dot-board")?.classList.contains("pg-dots-fade"),
    );
  await expect.poll(async () => faded()).toBe(true);

  await page.getByRole("button", { name: "Hide controls" }).click();
  // Mid-slide (~150ms) the column is still faded; dots must not pop back
  // under the trailing sliver.
  await page.waitForTimeout(150);
  expect(await faded()).toBe(true);
  // Once the 300ms slide ends, the fade lifts.
  await page.waitForTimeout(500);
  expect(await faded()).toBe(false);
  expectCleanBrowser(watch);
});

test("phone sheet keeps stage and controls on screen together, edits live", async ({
  browser,
}) => {
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    reducedMotion: "reduce",
  });
  const page = await ctx.newPage();
  const watch = watchBrowser(page);
  await gotoPage(page, "/components/action-button", { waitUntil: "domcontentloaded" });
  await expect(page.getByTestId("fps")).toHaveText(/^\d+ fps$/);
  const demo = page.getByTestId("component-demo");
  const sheet = page.getByTestId("playground-controls");
  const handle = page.getByRole("button", { name: "Controls panel size" });

  // The sheet docks at half height; stage and sheet share the viewport.
  await expect(sheet).toHaveAttribute("data-snap", "half");
  const sheetBox = await sheet.boundingBox();
  const demoBox = await demo.boundingBox();
  expect(sheetBox).toBeTruthy();
  expect(demoBox).toBeTruthy();
  expect((sheetBox?.height ?? 0) / 844).toBeGreaterThan(0.4);
  expect(demoBox!.y + demoBox!.height / 2 < (sheetBox?.y ?? 9999)).toBe(true);
  // The dev feedback toolbar never overlaps the sheet on phones (hidden
  // by the playground route class, or absent in the built preview).
  const barDisplay = await page.evaluate(() => {
    const bar = document.querySelector("agentation-toolbar");
    return bar ? getComputedStyle(bar).display : "absent";
  });
  expect(["none", "absent"]).toContain(barDisplay);

  // Editing a control with the sheet open changes the visible demo.
  await sheet.getByRole("textbox", { name: "Label" }).fill("Changed live");
  await expect(demo.getByText("Changed live").first()).toBeVisible();

  // Reset all stays reachable in the sheet's header row.
  await expect(sheet.getByRole("button", { name: "Reset all" })).toBeVisible();

  // Tap the handle: half -> tall -> peek.
  await handle.tap();
  await expect(sheet).toHaveAttribute("data-snap", "tall");
  await page.waitForTimeout(400);
  expect(((await sheet.boundingBox())?.height ?? 0) / 844).toBeGreaterThan(0.65);
  await handle.tap();
  await expect(sheet).toHaveAttribute("data-snap", "peek");
  await expect
    .poll(async () => Math.round((await sheet.boundingBox())?.height ?? 0))
    .toBeLessThanOrEqual(60);

  // Dragging the handle up from peek snaps out to half.
  const hb = await handle.boundingBox();
  await page.mouse.move(hb!.x + hb!.width / 2, hb!.y + hb!.height / 2);
  await page.mouse.down();
  await page.mouse.move(hb!.x + hb!.width / 2, hb!.y - 180, { steps: 10 });
  await page.mouse.up();
  await expect(sheet).toHaveAttribute("data-snap", "half");

  // Keyboard arrows on the handle change snap too.
  await handle.focus();
  await page.keyboard.press("ArrowDown");
  await expect(sheet).toHaveAttribute("data-snap", "peek");
  await page.keyboard.press("ArrowUp");
  await expect(sheet).toHaveAttribute("data-snap", "half");

  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
  ).toBe(true);
  expectCleanBrowser(watch);
  await ctx.close();
});

test("the tall sheet snap persists across reloads, legacy values map back", async ({
  browser,
}) => {
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    reducedMotion: "reduce",
  });
  const page = await ctx.newPage();
  const watch = watchBrowser(page);
  await gotoPage(page, "/components/action-button", { waitUntil: "domcontentloaded" });
  await expect(page.getByTestId("fps")).toHaveText(/^\d+ fps$/);
  const sheet = page.getByTestId("playground-controls");
  await expect(sheet).toHaveAttribute("data-snap", "half");

  // Tap to tall: the snap itself is stored and survives a reload.
  await page.getByRole("button", { name: "Controls panel size" }).tap();
  await expect(sheet).toHaveAttribute("data-snap", "tall");
  await expect
    .poll(async () =>
      page.evaluate(() => localStorage.getItem("uilab:playground-controls")),
    )
    .toBe("tall");
  await gotoPage(page, "/components/action-button", { waitUntil: "domcontentloaded" });
  await expect(sheet).toHaveAttribute("data-snap", "tall");

  // Legacy open/closed values still map onto snaps (closed = peek).
  for (const [stored, expected] of [
    ["closed", "peek"],
    ["open", "half"],
    ["peek", "peek"],
  ] as const) {
    await page.evaluate((value) => {
      localStorage.setItem("uilab:playground-controls", value);
    }, stored);
    await gotoPage(page, "/components/action-button", { waitUntil: "domcontentloaded" });
    await expect(sheet).toHaveAttribute("data-snap", expected);
  }
  expectCleanBrowser(watch);
  await ctx.close();
});

test("landscape phones dock the sheet as a right side panel", async ({ browser }) => {
  const ctx = await browser.newContext({
    viewport: { width: 844, height: 390 },
    hasTouch: true,
    isMobile: true,
    reducedMotion: "reduce",
  });
  const page = await ctx.newPage();
  const watch = watchBrowser(page);
  await gotoPage(page, "/components/action-button", { waitUntil: "domcontentloaded" });
  await expect(page.getByTestId("fps")).toHaveText(/^\d+ fps$/);
  const sheet = page.getByTestId("playground-controls");
  const sheetBox = await sheet.boundingBox();
  const demoBox = await page.getByTestId("component-demo").boundingBox();
  expect(sheetBox).toBeTruthy();
  expect(Math.abs((sheetBox?.width ?? 0) - 344)).toBeLessThanOrEqual(2);
  expect((sheetBox!.x + sheetBox!.width) / 844).toBeGreaterThan(0.95);
  // The demo ends where the side panel begins (flush, never under it).
  expect(demoBox!.x + demoBox!.width).toBeLessThanOrEqual((sheetBox?.x ?? 9999) + 1);
  // Tab bar stays on one row inside the side panel.
  const tops = await sheet.evaluate((root) =>
    [...root.querySelectorAll('[role="tab"]')].map((tab) =>
      Math.round(tab.getBoundingClientRect().top),
    ),
  );
  expect(tops.every((top) => top === tops[0])).toBe(true);
  expectCleanBrowser(watch);
  await ctx.close();
});

for (const viewport of [
  { width: 375, height: 667 },
  { width: 360, height: 640 },
]) {
  test(`phone sheet header reset never covers fields at ${viewport.width}x${viewport.height}`, async ({
    browser,
  }) => {
    const ctx = await browser.newContext({
      viewport,
      hasTouch: true,
      isMobile: true,
      reducedMotion: "reduce",
    });
    const page = await ctx.newPage();
    const watch = watchBrowser(page);
    await gotoPage(page, "/components/field", { waitUntil: "domcontentloaded" });
    await expect(page.getByTestId("fps")).toHaveText(/^\d+ fps$/);
    const sheet = page.getByTestId("playground-controls");
    await expect(sheet).toHaveAttribute("data-snap", "half");

    // The stage keeps at least ~200px at the half snap on short phones.
    const stageBox = await page.locator(".pg-stage-scroll").boundingBox();
    expect(stageBox?.height ?? 0).toBeGreaterThanOrEqual(200);

    // Reset all lives in the header row now (no footer strip): scroll
    // the sheet content to the very end and the last field must never
    // intersect the reset button, which stays pinned above the tabs.
    await expect(sheet.getByRole("button", { name: "Reset all" })).toBeVisible();
    await sheet.evaluate((root) => {
      const panel = root.querySelector(".pg-tabpanels [data-selected]");
      if (panel) {
        panel.scrollTop = panel.scrollHeight;
      }
    });
    await page.waitForTimeout(300);
    const overlap = await sheet.evaluate((root) => {
      const reset = [...root.querySelectorAll("button")].find((button) =>
        button.textContent?.includes("Reset all"),
      );
      const fields = [...root.querySelectorAll("input")];
      const last = fields.at(-1);
      if (!reset || !last) {
        return 9999;
      }
      const resetBox = reset.getBoundingClientRect();
      const fieldBox = last.getBoundingClientRect();
      const shared =
        Math.min(resetBox.bottom, fieldBox.bottom) - Math.max(resetBox.top, fieldBox.top);
      return Math.max(0, shared);
    });
    expect(overlap).toBe(0);
    expectCleanBrowser(watch);
    await ctx.close();
  });
}

test("inspect overlay measures, resizes, pads, walks up and resets", async ({ page }) => {
  const watch = watchBrowser(page);
  await page.setViewportSize({ width: 1270, height: 715 });
  await gotoPage(page, "/components/action-button", { waitUntil: "domcontentloaded" });
  await expect(page.getByTestId("fps")).toHaveText(/^\d+ fps$/);
  const demo = page.getByTestId("component-demo");
  const approve = demo.getByRole("button", { name: "Approve" }).first();
  const overlay = page.locator('[data-inspect="root"]');

  // Nothing is drawn at rest.
  await expect(overlay).toHaveCount(0);

  const before = await approve.boundingBox();
  expect(before).toBeTruthy();
  await approve.hover();
  await expect(overlay).toBeVisible();
  await expect(overlay).toContainText(
    `${Math.round(before!.width)} × ${Math.round(before!.height)}`,
  );
  // The overlay never intercepts the demo's own pointer flow.
  expect(await overlay.evaluate((el) => getComputedStyle(el).pointerEvents)).toBe("none");

  // Dragging the east handle grows the button by the dragged amount (4px snap).
  const east = overlay.locator('[data-inspect-handle="e"]');
  const eastBox = await east.boundingBox();
  expect(eastBox).toBeTruthy();
  await page.mouse.move(eastBox!.x + 4, eastBox!.y + 4);
  await page.mouse.down();
  await page.mouse.move(eastBox!.x + 44, eastBox!.y + 4, { steps: 8 });
  await page.mouse.up();
  await expect
    .poll(async () => Math.round((await approve.boundingBox())?.width ?? 0))
    .toBeGreaterThan((before?.width ?? 0) + 30);
  const grown = await approve.boundingBox();
  expect(Math.abs((grown?.width ?? 0) - (before?.width ?? 0) - 40)).toBeLessThanOrEqual(
    4,
  );

  // Dragging the right padding band grows padding-right by the drag.
  const padBefore = await approve.evaluate((el) =>
    Number.parseFloat(getComputedStyle(el).paddingRight),
  );
  const zone = overlay.locator('[data-inspect-zone="right"]');
  const zoneBox = await zone.boundingBox();
  expect(zoneBox).toBeTruthy();
  await page.mouse.move(
    zoneBox!.x + zoneBox!.width / 2,
    zoneBox!.y + zoneBox!.height / 2,
  );
  await page.mouse.down();
  await page.mouse.move(
    zoneBox!.x + zoneBox!.width / 2 + 8,
    zoneBox!.y + zoneBox!.height / 2,
    {
      steps: 6,
    },
  );
  await page.mouse.up();
  await expect
    .poll(async () => {
      const now = await approve.evaluate((el) =>
        Number.parseFloat(getComputedStyle(el).paddingRight),
      );
      return now >= padBefore + 6 && now <= padBefore + 10;
    })
    .toBe(true);

  // The breadcrumb walks up to the stage root.
  await overlay.getByRole("button", { name: "Stage", exact: true }).click();
  const demoBox = await demo.boundingBox();
  await expect(overlay).toContainText(`${Math.round(demoBox!.width)} ×`);

  // Esc clears the pinned target; hovering the button again and pressing
  // Esc resets its overrides back to the component's own size.
  await page.keyboard.press("Escape");
  await approve.hover();
  await page.keyboard.press("Escape");
  await expect
    .poll(async () => approve.evaluate((el) => el.getAttribute("style") ?? ""))
    .not.toContain("width");
  await expect
    .poll(async () => Math.round((await approve.boundingBox())?.width ?? 0))
    .toBe(Math.round(before!.width));

  // The Size tab is the numeric twin of the drag handles.
  await approve.hover();
  const panel = page.getByTestId("playground-controls");
  await panel.getByRole("tab", { name: "Size", exact: true }).click();
  await panel.getByLabel("Width", { exact: true }).fill("200");
  await expect
    .poll(async () => Math.round((await approve.boundingBox())?.width ?? 0))
    .toBeGreaterThanOrEqual(198);
  await expect
    .poll(async () => Math.round((await approve.boundingBox())?.width ?? 0))
    .toBeLessThanOrEqual(202);

  // Overrides surface in Usage as layout-tweak classes.
  await panel.getByRole("tab", { name: "Usage", exact: true }).click();
  await expect(page.locator("#playground pre").last()).toContainText("w-[200px]");

  // Alt+I toggles the overlay off and on; overrides stay applied while
  // off, and the Size tab says so with a reset instead of an empty hint.
  await page.keyboard.press("Alt+i");
  await approve.hover();
  await expect(overlay).toHaveCount(0);
  await panel.getByRole("tab", { name: "Size", exact: true }).click();
  await expect(panel.getByText(/still applied while inspect is off/)).toBeVisible();
  await expect(
    panel.getByRole("tabpanel", { name: "Size", exact: true }).getByText(/w-\[200px\]!/),
  ).toBeVisible();
  await panel.getByRole("button", { name: "Reset overrides" }).click();
  await expect
    .poll(async () => approve.evaluate((el) => el.getAttribute("style") ?? ""))
    .not.toContain("width");
  await expect(panel.getByText(/Hover an element in the stage/)).toBeVisible();
  await page.keyboard.press("Alt+i");
  await approve.hover();
  await expect(overlay).toBeVisible();
  expectCleanBrowser(watch);
});

test("hovering empty stage space or the gap between fields selects nothing", async ({
  page,
}) => {
  const watch = watchBrowser(page);
  await page.setViewportSize({ width: 1270, height: 715 });
  await gotoPage(page, "/components/field", { waitUntil: "domcontentloaded" });
  await expect(page.getByTestId("fps")).toHaveText(/^\d+ fps$/);
  const overlay = page.locator('[data-inspect="root"]');
  const demo = demoArea(page);
  const demoBox = await demo.boundingBox();
  expect(demoBox).toBeTruthy();

  // Empty space inside the stage wrapper, beside the centered field, is
  // not an element to inspect.
  await page.mouse.move(demoBox!.x + 8, demoBox!.y + 8, { steps: 4 });
  await expect(overlay).toHaveCount(0);

  // The gap between the first two fields is layout space, not a target.
  // (The first field's hint sits below its input, so the gap runs from the
  // hint's bottom edge to the second field's label.)
  const input = demo.getByRole("textbox", { name: "Agent name" });
  const inputBox = await input.boundingBox();
  const hintBox = await demo.getByText("Shown in traces and approvals.").boundingBox();
  const nextLabelBox = await demo.getByText("Due date", { exact: true }).boundingBox();
  expect(inputBox).toBeTruthy();
  expect(hintBox).toBeTruthy();
  expect(nextLabelBox).toBeTruthy();
  // Near the column's right edge, clear of the breadcrumb bar that parks
  // below a selected element (hovering the bar itself keeps the target).
  const gapX = inputBox!.x + inputBox!.width - 12;
  const gapY = (hintBox!.y + hintBox!.height + nextLabelBox!.y) / 2;
  await page.mouse.move(gapX, gapY, { steps: 4 });
  await page.mouse.move(gapX, gapY);
  await expect(overlay).toHaveCount(0);

  // A real control still inspects, and leaving it for empty space clears.
  await input.hover();
  await expect(overlay).toBeVisible();
  await page.mouse.move(demoBox!.x + 8, demoBox!.y + 8, { steps: 4 });
  await expect(overlay).toHaveCount(0);
  expectCleanBrowser(watch);
});

test("demo body text stays selectable while empty stage background does not", async ({
  page,
}) => {
  const watch = watchBrowser(page);
  await page.setViewportSize({ width: 1270, height: 715 });
  await gotoPage(page, "/components/field", { waitUntil: "domcontentloaded" });
  await expect(page.getByTestId("fps")).toHaveText(/^\d+ fps$/);

  const dragSelect = async (x1: number, y1: number, x2: number, y2: number) => {
    await page.mouse.move(x1, y1);
    await page.mouse.down();
    await page.mouse.move(x2, y2, { steps: 8 });
    await page.mouse.up();
    return page.evaluate(() => window.getSelection()?.toString() ?? "");
  };

  // Dragging across demo body text selects it. Start/end a little inside
  // the text so the overlay's resize handles on the edges cannot swallow
  // the mousedown.
  const hint = demoArea(page).getByText("Shown in traces and approvals.");
  const hintBox = await hint.boundingBox();
  expect(hintBox).toBeTruthy();
  const hintY = hintBox!.y + hintBox!.height / 2;
  const selected = await dragSelect(
    hintBox!.x + 24,
    hintY,
    hintBox!.x + hintBox!.width - 24,
    hintY,
  );
  expect(selected).toContain("in traces and approvals");
  await expect
    .poll(() => hint.evaluate((el) => getComputedStyle(el).userSelect))
    .toBe("text");

  // Dragging across empty stage-scroll background selects nothing.
  const scroll = page.locator(".pg-stage-scroll");
  const scrollBox = await scroll.boundingBox();
  expect(scrollBox).toBeTruthy();
  // A drag that starts on user-select:none does not clear the old
  // selection, so clear it explicitly before measuring the empty drag.
  await page.evaluate(() => window.getSelection()?.removeAllRanges());
  const empty = await dragSelect(
    scrollBox!.x + 60,
    scrollBox!.y + 24,
    scrollBox!.x + 220,
    scrollBox!.y + 24,
  );
  expect(empty).toBe("");
  await expect
    .poll(() => scroll.evaluate((el) => getComputedStyle(el).userSelect))
    .toBe("none");
  expectCleanBrowser(watch);
});

test("Size tab drafts follow stage drags, except while typing", async ({ page }) => {
  const watch = watchBrowser(page);
  await page.setViewportSize({ width: 1270, height: 715 });
  await gotoPage(page, "/components/action-button", { waitUntil: "domcontentloaded" });
  await expect(page.getByTestId("fps")).toHaveText(/^\d+ fps$/);
  const demo = page.getByTestId("component-demo");
  const approve = demo.getByRole("button", { name: "Approve" }).first();
  const panel = page.getByTestId("playground-controls");
  const widthField = panel.getByLabel("Width", { exact: true });

  await approve.hover();
  await panel.getByRole("tab", { name: "Size", exact: true }).click();
  const before = await approve.boundingBox();
  await expect(widthField).toHaveValue(String(Math.round(before!.width)));

  // A stage drag resizes the element; the unfocused draft follows.
  await approve.hover();
  const east = page.locator('[data-inspect-handle="e"]');
  const eastBox = await east.boundingBox();
  await page.mouse.move(eastBox!.x + 4, eastBox!.y + 4);
  await page.mouse.down();
  await page.mouse.move(eastBox!.x + 44, eastBox!.y + 4, { steps: 8 });
  await page.mouse.up();
  // 4px snap: 81 + 40 lands on 120, not 121.
  const grown = Math.round(((before?.width ?? 0) + 40) / 4) * 4;
  await expect
    .poll(async () => Math.round((await approve.boundingBox())?.width ?? 0))
    .toBe(grown);
  await expect.poll(async () => widthField.inputValue()).toBe(String(grown));

  // While typing, the focused draft keeps its raw text even though the
  // patch (and the measured selection) has already moved; blur settles it.
  await widthField.fill("090");
  await expect(widthField).toHaveValue("090");
  await expect
    .poll(async () => Math.round((await approve.boundingBox())?.width ?? 0))
    .toBe(90);
  await widthField.blur();
  await expect(widthField).toHaveValue("90");

  // Typed sizes clamp to sane bounds: 4000px for width, 200px padding.
  await widthField.fill("99999");
  await expect
    .poll(async () => approve.evaluate((el) => el.getAttribute("style") ?? ""))
    .toContain("width: 4000px");
  await panel.getByLabel("Top", { exact: true }).fill("999");
  await expect
    .poll(async () => approve.evaluate((el) => el.getAttribute("style") ?? ""))
    .toContain("padding-top: 200px");
  await panel.getByRole("button", { name: "Reset element" }).click();
  await expect
    .poll(async () => approve.evaluate((el) => el.getAttribute("style") ?? ""))
    .not.toContain("width");
  expectCleanBrowser(watch);
});

test("breadcrumb HUD avoids neighbouring content and keeps clear of the rulers", async ({
  page,
}) => {
  const watch = watchBrowser(page);
  await page.setViewportSize({ width: 1270, height: 715 });
  await gotoPage(page, "/components/field", { waitUntil: "domcontentloaded" });
  await expect(page.getByTestId("fps")).toHaveText(/^\d+ fps$/);
  const input = page.getByRole("textbox", { name: "Agent name" });
  await input.hover();
  const overlay = page.locator('[data-inspect="root"]');
  await expect(overlay).toBeVisible();
  // Both sides of the input are covered (label above, helper below), so
  // crumbs and the size pill park together in the unified HUD bar.
  const hud = overlay.locator('[data-inspect="hud"]');
  await expect(hud).toBeVisible();
  await expect(overlay.locator('[data-inspect="size-pill"]')).toHaveText("384 × 36");

  // The HUD clears the field's own label above and helper text below,
  // and stays at least 30px clear of the stage edges (24px ruler + gap).
  const overlaps = await page.evaluate(() => {
    type Box = { top: number; bottom: number; left: number; right: number };
    const spans = (a: Box | null, b: Box | null) =>
      !!a &&
      !!b &&
      a.left < b.right - 1 &&
      a.right > b.left + 1 &&
      a.top < b.bottom - 1 &&
      a.bottom > b.top + 1;
    const demo = document.querySelector('[data-testid="component-demo"]');
    const textbox = demo?.querySelector("input");
    const helperId = textbox?.getAttribute("aria-describedby")?.split(" ")[0];
    const root = document.querySelector('[data-inspect="root"]');
    const [hudBox, labelBox, helperBox, pillBox] = [
      document.querySelector('[data-inspect="hud"]'),
      demo?.querySelector("label"),
      helperId ? demo?.querySelector(`#${CSS.escape(helperId)}`) : null,
      document.querySelector('[data-inspect="size-pill"]'),
    ].map((el) => {
      if (!el) {
        return null;
      }
      const box = el.getBoundingClientRect();
      return { top: box.top, bottom: box.bottom, left: box.left, right: box.right };
    });
    const rootBox = root?.getBoundingClientRect();
    return {
      label: spans(hudBox, labelBox),
      helper: spans(hudBox, helperBox),
      pillLabel: spans(pillBox, labelBox),
      pillHelper: spans(pillBox, helperBox),
      hudTopClearance: hudBox && rootBox ? hudBox.top - rootBox.top : 0,
      hudLeftClearance: hudBox && rootBox ? hudBox.left - rootBox.left : 0,
    };
  });
  expect(overlaps.label).toBe(false);
  expect(overlaps.helper).toBe(false);
  expect(overlaps.pillLabel).toBe(false);
  expect(overlaps.pillHelper).toBe(false);
  expect(overlaps.hudTopClearance).toBeGreaterThanOrEqual(30);
  expect(overlaps.hudLeftClearance).toBeGreaterThanOrEqual(30);
  expectCleanBrowser(watch);
});

test("compact elements show no padding labels over their own text", async ({ page }) => {
  const watch = watchBrowser(page);
  await page.setViewportSize({ width: 1270, height: 715 });
  await gotoPage(page, "/components/action-button", { waitUntil: "domcontentloaded" });
  await expect(page.getByTestId("fps")).toHaveText(/^\d+ fps$/);
  const approve = page
    .getByTestId("component-demo")
    .getByRole("button", { name: "Approve" })
    .first();
  await approve.hover();
  const overlay = page.locator('[data-inspect="root"]');
  await expect(overlay).toBeVisible();
  await expect(overlay.locator('[data-inspect="size-pill"]')).toBeVisible();
  // The button's 14px side padding is still shaded and draggable, but
  // its text chip is suppressed: on an 81x32 button it covered "Approve".
  await expect(overlay.getByText("14px", { exact: true })).toHaveCount(0);
  // ...and the demo button itself stays clickable under the overlay.
  await approve.click();
  expectCleanBrowser(watch);
});

test("the inspect toggle is hidden below lg", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await gotoPage(page, "/components/field", { waitUntil: "domcontentloaded" });
  await expect(page.getByTestId("fps")).toHaveText(/^\d+ fps$/);
  await expect(page.getByRole("button", { name: "Inspect and resize" })).toBeHidden();
});

test("the inspect toggle is absent for coarse pointers at lg", async ({ browser }) => {
  // A touch context reports a coarse primary pointer even at lg width.
  const ctx = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    hasTouch: true,
  });
  const page = await ctx.newPage();
  const watch = watchBrowser(page);
  await gotoPage(page, "/components/action-button", { waitUntil: "domcontentloaded" });
  await expect(page.getByTestId("fps")).toHaveText(/^\d+ fps$/);
  expect(await page.evaluate(() => matchMedia("(pointer: fine)").matches)).toBe(false);
  await expect(page.getByRole("button", { name: "Inspect and resize" })).toHaveCount(0);
  expectCleanBrowser(watch);
  await ctx.close();
});

test("layout tweak classes win over w-full in the built CSS", async ({ page }) => {
  const watch = watchBrowser(page);
  await gotoPage(page, "/components/action-button", { waitUntil: "domcontentloaded" });
  await expect(page.getByTestId("fps")).toHaveText(/^\d+ fps$/);
  // The form the Usage tab emits (important modifier) must beat the
  // w-full already on field-like elements in the cascade.
  const width = await page.evaluate(() => {
    const host = document.createElement("div");
    host.style.width = "400px";
    const el = document.createElement("div");
    el.className = "w-full w-[200px]!";
    host.append(el);
    document.body.append(host);
    const measured = el.getBoundingClientRect().width;
    host.remove();
    return measured;
  });
  expect(Math.round(width)).toBe(200);
  expectCleanBrowser(watch);
});

test("playground header switches components via the picker and steps sideways", async ({
  page,
}) => {
  const watch = watchBrowser(page);
  await page.setViewportSize({ width: 1270, height: 715 });
  await gotoPage(page, "/components/field", { waitUntil: "domcontentloaded" });
  await expect(page.getByTestId("fps")).toHaveText(/^\d+ fps$/);
  const panel = page.getByTestId("playground-controls");

  const switcher = panel.getByRole("button", { name: "Switch component", exact: true });
  await expect(switcher).toBeVisible();
  await expect(switcher).toHaveAttribute("aria-haspopup", "dialog");
  await expect(switcher).toContainText("Field");
  // Reset all keeps its exact name next to the switcher.
  await expect(panel.getByRole("button", { name: "Reset all" })).toBeVisible();

  // Prev/next neighbours (catalog order): Field -> List Row.
  await panel.getByRole("button", { name: "Next component: List Row" }).click();
  await expect(page).toHaveURL(/\/components\/list-row/);
  await expect(page.getByTestId("fps")).toHaveText(/^\d+ fps$/);

  // The switcher opens the site picker, pre-focused for typing.
  const panelAfter = page.getByTestId("playground-controls");
  await panelAfter.getByRole("button", { name: "Switch component", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  const input = dialog.getByRole("combobox", { name: /search components and docs/i });
  await expect(input).toBeFocused();
  await input.fill("tool queue");
  await page.getByRole("option", { name: /Tool Approval Queue/ }).click();
  await expect(page).toHaveURL(/\/components\/tool-approval-queue/);
  expectCleanBrowser(watch);
});

for (const viewport of [
  { width: 360, height: 640 },
  { width: 375, height: 667 },
]) {
  test(`playground phone header has no clipping or overlap at ${viewport.width}px`, async ({
    browser,
  }) => {
    const ctx = await browser.newContext({
      viewport,
      hasTouch: true,
      isMobile: true,
      reducedMotion: "reduce",
    });
    const page = await ctx.newPage();
    const watch = watchBrowser(page);
    await gotoPage(page, "/components/field", { waitUntil: "domcontentloaded" });
    await expect(page.getByTestId("fps")).toHaveText(/^\d+ fps$/);
    const panel = page.getByTestId("playground-controls");
    const switcher = panel.getByRole("button", { name: "Switch component", exact: true });
    const reset = panel.getByRole("button", { name: "Reset all" });
    await expect(switcher).toBeVisible();
    await expect(reset).toBeVisible();
    // Prev/next stay desktop-only, so phones keep a clean two-control row.
    await expect(panel.getByRole("button", { name: /Previous component/ })).toBeHidden();
    await expect(panel.getByRole("button", { name: /Next component/ })).toBeHidden();

    const boxes = await page.evaluate(() => {
      const panelBox = document
        .querySelector('[data-testid="playground-controls"]')
        ?.getBoundingClientRect();
      const switcherBox = [...document.querySelectorAll("button")]
        .find((button) => button.getAttribute("aria-label") === "Switch component")
        ?.getBoundingClientRect();
      const resetBox = [...document.querySelectorAll("button")]
        .find((button) => button.textContent?.includes("Reset all"))
        ?.getBoundingClientRect();
      return { panelBox, switcherBox, resetBox };
    });
    expect(boxes.panelBox).toBeTruthy();
    expect(boxes.switcherBox).toBeTruthy();
    expect(boxes.resetBox).toBeTruthy();
    // No overlap between switcher and Reset, both inside the panel.
    expect(boxes.switcherBox!.right).toBeLessThanOrEqual(boxes.resetBox!.left - 2);
    expect(boxes.resetBox!.right).toBeLessThanOrEqual(boxes.panelBox!.right + 1);
    expect(boxes.switcherBox!.left).toBeGreaterThanOrEqual(boxes.panelBox!.left - 1);
    // The truncated name still shows on one row (same vertical centre).
    expect(Math.abs(boxes.switcherBox!.top - boxes.resetBox!.top)).toBeLessThanOrEqual(6);
    expectCleanBrowser(watch);
    await ctx.close();
  });
}
