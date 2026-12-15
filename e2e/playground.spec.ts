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

test("prop controls update the demo in place, and Reset all restores it", async ({
  page,
}) => {
  const watch = watchBrowser(page);
  await gotoPage(page, "/components/field", { waitUntil: "domcontentloaded" });
  await expect(demoArea(page).getByText("Agent name")).toBeVisible();

  await page.getByRole("textbox", { name: "Label" }).fill("Playground name");
  await expect(demoArea(page).getByText("Playground name")).toBeVisible();
  await expect(page.locator("#playground pre")).toContainText('label="Playground name"');

  await page.getByRole("switch", { name: "Disabled" }).click();
  await expect(
    demoArea(page).getByRole("textbox", { name: "Playground name" }),
  ).toBeDisabled();

  await page.getByRole("button", { name: "Reset all" }).click();
  await expect(demoArea(page).getByText("Agent name")).toBeVisible();
  await expect(page.getByRole("switch", { name: "Disabled" })).not.toBeChecked();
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

test("theme, language and background come from the Preview controls", async ({
  page,
}) => {
  const watch = watchBrowser(page);
  await gotoPage(page, "/components/stat-grid", { waitUntil: "domcontentloaded" });
  await expect(page.getByTestId("fps")).toHaveText(/^\d+ fps$/);

  const shell = page.locator("#playground > div");
  await page.getByRole("radio", { name: "Dark", exact: true }).click();
  await expect(shell).toHaveClass(/dark/);
  await page.getByRole("radio", { name: "System", exact: true }).first().click();
  await expect(shell).not.toHaveClass(/dark|light/);

  await page.getByRole("radio", { name: "Plain", exact: true }).click();
  await expect(
    demoArea(page).evaluate((stage) => stage.closest(".dot-board") !== null),
  ).resolves.toBe(false);
  await page.getByRole("radio", { name: "Dots", exact: true }).click();
  await expect(
    demoArea(page).evaluate((stage) => stage.closest(".dot-board") !== null),
  ).resolves.toBe(true);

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
  await expect(handle).toHaveAttribute("aria-valuenow", "35");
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
  // The panel footer stays inside the floating panel instead of spilling out.
  const contained = await page.evaluate(() => {
    const box = document
      .querySelector('[data-testid="playground-controls"]')
      ?.getBoundingClientRect();
    const footer = [...document.querySelectorAll("button")]
      .find((b) => b.textContent?.trim() === "Reset all")
      ?.getBoundingClientRect();
    return !!box && !!footer && footer.bottom <= box.bottom && footer.top >= box.top;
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
});
