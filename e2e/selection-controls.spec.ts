import { test, expect } from "@playwright/test";
import {
  expectAriaReferences,
  expectCleanBrowser,
  gotoComponent,
  mockExternalServices,
  demoArea,
  showRightToLeft,
  switchVariant,
  watchBrowser,
} from "./helpers";

test.beforeEach(async ({ page }) => {
  await mockExternalServices(page);
});

test.describe("selection, disclosure and input primitives", () => {
  test("segmented control selects by pointer, roves by keyboard and preserves uncontrolled state", async ({
    page,
  }) => {
    const watch = watchBrowser(page);
    await gotoComponent(page, "segmented-control");

    const plan = page.getByRole("radio", { name: "Plan" });
    const act = page.getByRole("radio", { name: "Act" });
    await expect(plan).toHaveAttribute("aria-checked", "true");
    await act.click();
    await expect(act).toHaveAttribute("aria-checked", "true");
    await expect(plan).toHaveAttribute("aria-checked", "false");

    await act.focus();
    await page.keyboard.press("ArrowLeft");
    await expect(plan).toHaveAttribute("aria-checked", "true");
    await expect(plan).toBeFocused();
    await expectAriaReferences(page);
    expectCleanBrowser(watch);
  });

  test("segmented control reverses horizontal arrow movement in RTL", async ({
    page,
  }) => {
    const watch = watchBrowser(page);
    await gotoComponent(page, "segmented-control");
    await showRightToLeft(page);

    const group = demoArea(page).getByRole("radiogroup").last();
    await expect(group.locator("xpath=ancestor::*[@dir][1]")).toHaveAttribute(
      "dir",
      "rtl",
    );
    const first = group.getByRole("radio").first();
    await first.click();
    await page.keyboard.press("ArrowLeft");
    await expect(group.getByRole("radio").nth(1)).toHaveAttribute("aria-checked", "true");
    expectCleanBrowser(watch);
  });

  test("tabs support click, automatic keyboard activation, disabled tabs and persistent lazy panels", async ({
    page,
  }) => {
    const watch = watchBrowser(page);
    await gotoComponent(page, "tab-panels");

    const answer = page.getByRole("tab", { name: "Answer" });
    const sources = page.getByRole("tab", { name: /Sources/ });
    const steps = page.getByRole("tab", { name: /Steps/ });
    const raw = page.getByRole("tab", { name: "Raw" });
    await expect(answer).toHaveAttribute("aria-selected", "true");
    await expect(raw).toBeDisabled();

    await sources.click();
    await expect(sources).toHaveAttribute("aria-selected", "true");
    await expect(page.getByText(/6 sources/)).toBeVisible();

    await sources.focus();
    await page.keyboard.press("ArrowRight");
    await expect(steps).toHaveAttribute("aria-selected", "true");
    await expect(steps).toBeFocused();

    await answer.click();
    await expect(page.getByText(/6 sources/)).toBeHidden();
    await sources.click();
    await expect(page.getByText(/6 sources/)).toBeVisible();
    await expectAriaReferences(page);
    expectCleanBrowser(watch);
  });

  test("switch and checkbox expose correct states and do not emit controlled-state warnings", async ({
    page,
  }) => {
    const watch = watchBrowser(page);
    await gotoComponent(page, "choice-controls");

    // Scoped to the demo: the playground panel beside it has switches too.
    const off = demoArea(page).getByRole("switch", { name: "Off" });
    const on = demoArea(page).getByRole("switch", { name: "On" });
    await expect(off).toHaveAttribute("aria-checked", "false");
    await expect(on).toHaveAttribute("aria-checked", "true");
    await off.click();
    await expect(off).toHaveAttribute("aria-checked", "true");
    await off.focus();
    await page.keyboard.press("Space");
    await expect(off).toHaveAttribute("aria-checked", "false");

    const unchecked = demoArea(page).getByRole("checkbox", { name: "Unchecked" });
    const mixed = demoArea(page).getByRole("checkbox", { name: "Mixed" });
    await expect(unchecked).toHaveAttribute("aria-checked", "false");
    await expect(mixed).toHaveAttribute("aria-checked", "mixed");
    await unchecked.click();
    await expect(unchecked).toHaveAttribute("aria-checked", "true");
    expectCleanBrowser(watch);
  });

  test("radio group supports pointer and roving keyboard selection", async ({ page }) => {
    const watch = watchBrowser(page);
    await gotoComponent(page, "choice-controls");
    const small = demoArea(page).getByRole("radio", { name: "Small" });
    const medium = demoArea(page).getByRole("radio", { name: "Medium" });
    const large = demoArea(page).getByRole("radio", { name: "Large" });

    await expect(medium).toHaveAttribute("aria-checked", "true");
    await large.click();
    await expect(large).toHaveAttribute("aria-checked", "true");
    await large.focus();
    await page.keyboard.press("ArrowLeft");
    await expect(medium).toHaveAttribute("aria-checked", "true");
    await page.keyboard.press("ArrowLeft");
    await expect(small).toHaveAttribute("aria-checked", "true");
    expectCleanBrowser(watch);
  });

  test("slider keyboard input changes value, respects step and exposes value metadata", async ({
    page,
  }) => {
    const watch = watchBrowser(page);
    await gotoComponent(page, "range-slider");
    const slider = page.getByRole("slider", { name: "Temperature" });

    await expect(slider).toHaveAttribute("min", "0");
    await expect(slider).toHaveAttribute("max", "2");
    await expect(slider).toHaveValue("0.7");
    await slider.focus();
    await page.keyboard.press("ArrowRight");
    await expect(slider).toHaveValue("0.8");
    await page.keyboard.press("End");
    await expect(slider).toHaveValue("2");
    await page.keyboard.press("ArrowRight");
    await expect(slider).toHaveValue("2");
    expectCleanBrowser(watch);
  });

  test("range slider keeps independent thumbs keyboard-operable", async ({ page }) => {
    const watch = watchBrowser(page);
    await gotoComponent(page, "range-slider");
    await switchVariant(page, "Range");

    const minimum = page.getByRole("slider", { name: /minimum/i }).first();
    const maximum = page.getByRole("slider", { name: /maximum/i }).first();
    await expect(minimum).toHaveValue("150");
    await expect(maximum).toHaveValue("600");
    await minimum.focus();
    await page.keyboard.press("ArrowRight");
    await expect(minimum).toHaveValue("200");
    await maximum.focus();
    await page.keyboard.press("ArrowLeft");
    await expect(maximum).toHaveValue("550");
    expectCleanBrowser(watch);
  });

  test("accordion expands, collapses and keeps trigger-region relationships", async ({
    page,
  }) => {
    const watch = watchBrowser(page);
    await gotoComponent(page, "disclosure");
    const search = demoArea(page).getByRole("button", { name: /Web search/ });
    const query = demoArea(page).getByRole("button", { name: /Database query/ });

    await expect(search).toHaveAttribute("aria-expanded", "true");
    await expect(demoArea(page).getByText(/Searched “onboarding/)).toBeVisible();
    await query.click();
    await expect(query).toHaveAttribute("aria-expanded", "true");
    // The full query text only exists in the expanded panel; the trigger's
    // truncated label ("SELECT country, count…") must not match.
    const queryText = demoArea(page).getByText(
      /SELECT country, count\(\*\) FROM signups/,
    );
    await expect(queryText).toBeVisible();
    await expect(search).toHaveAttribute("aria-expanded", "false");
    await query.click();
    await expect(query).toHaveAttribute("aria-expanded", "false");
    await expect(queryText).toBeHidden();
    await expectAriaReferences(page);
    expectCleanBrowser(watch);
  });
});
