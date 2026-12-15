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
    demoArea(page).evaluate(
      (stage) => stage.parentElement?.getBoundingClientRect().width,
    );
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
    demoArea(page).evaluate((stage) =>
      stage.parentElement?.classList.contains("dot-board"),
    ),
  ).resolves.toBe(false);
  await page.getByRole("radio", { name: "Dots", exact: true }).click();
  await expect(
    demoArea(page).evaluate((stage) =>
      stage.parentElement?.classList.contains("dot-board"),
    ),
  ).resolves.toBe(true);

  await page.getByRole("radio", { name: "العربية" }).click();
  await expect(demoArea(page)).toHaveAttribute("dir", "rtl");
  await page.getByRole("radio", { name: "English" }).click();
  await expect(demoArea(page)).toHaveAttribute("dir", "ltr");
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
    const panel = stage?.parentElement;
    const controls = panel?.nextElementSibling;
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
