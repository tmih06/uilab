import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

import {
  demoArea,
  expectCleanBrowser,
  gotoComponent,
  mockExternalServices,
  watchBrowser,
} from "./helpers";

const inspector = (page: Page) => page.getByTestId("playground-controls");

function firstItemQuantity(text: string): number {
  const parsed: unknown = JSON.parse(text);
  if (!Array.isArray(parsed)) {
    return -1;
  }
  const first: unknown = parsed[0];
  if (typeof first !== "object" || first === null || !("quantity" in first)) {
    return -1;
  }
  return typeof first.quantity === "number" ? first.quantity : -1;
}

function itemCount(text: string): number {
  const parsed: unknown = JSON.parse(text);
  return Array.isArray(parsed) ? parsed.length : -1;
}

test.beforeEach(async ({ page }) => {
  await mockExternalServices(page);
  await page.setViewportSize({ width: 1270, height: 715 });
});

test("segmented-control keeps the semantic control and canvas selection in sync", async ({
  page,
}) => {
  const watch = watchBrowser(page);
  await gotoComponent(page, "segmented-control");

  const panelSelect = inspector(page).getByRole("combobox", { name: "Selected" });
  await expect(panelSelect).toHaveText("Plan");
  await demoArea(page).getByRole("radio", { name: "Act" }).click();
  await expect(panelSelect).toHaveText("Act");

  await panelSelect.click();
  await page.getByRole("option", { name: "Ask" }).click();
  await expect(demoArea(page).getByRole("radio", { name: "Ask" })).toBeChecked();
  expectCleanBrowser(watch);
});

test("choice-controls write canvas changes back to their custom controls", async ({
  page,
}) => {
  const watch = watchBrowser(page);
  await gotoComponent(page, "choice-controls");

  const panel = inspector(page);
  const switchControl = panel.getByRole("switch", { name: "Switch on" });
  await expect(switchControl).toHaveAttribute("aria-checked", "false");
  await demoArea(page).getByRole("switch", { name: "Off" }).click();
  await expect(switchControl).toHaveAttribute("aria-checked", "true");

  await switchControl.click();
  await expect(demoArea(page).getByRole("switch", { name: "Off" })).toHaveAttribute(
    "aria-checked",
    "false",
  );

  const checkboxState = panel.getByRole("combobox", { name: "Checkbox state" });
  await demoArea(page).getByRole("checkbox", { name: "Unchecked" }).click();
  await expect(checkboxState).toHaveText("Checked");

  await demoArea(page).getByRole("radio", { name: "Small" }).click();
  await expect(panel.getByRole("radio", { name: "Low" })).toBeChecked();
  expectCleanBrowser(watch);
});

test("action-menu mirrors nested menu item state", async ({ page }) => {
  const watch = watchBrowser(page);
  await gotoComponent(page, "action-menu");

  const reasoning = inspector(page).getByRole("switch", { name: "Show reasoning" });
  await expect(reasoning).toHaveAttribute("aria-checked", "true");
  await demoArea(page).getByRole("button", { name: "Actions", exact: true }).click();
  await page.getByRole("menuitemcheckbox", { name: /Show reasoning/ }).click();
  await expect(reasoning).toHaveAttribute("aria-checked", "false");
  await page.keyboard.press("Escape");
  expectCleanBrowser(watch);
});

test("range-slider mirrors scalar and tuple values as editable JSON", async ({
  page,
}) => {
  const watch = watchBrowser(page);
  await gotoComponent(page, "range-slider");

  const value = inspector(page).getByRole("textbox", { name: "Value" });
  const slider = demoArea(page).getByRole("slider", { name: "Temperature" });
  await slider.focus();
  await page.keyboard.press("ArrowRight");
  await expect(value).toHaveValue("0.8");

  await inspector(page).getByRole("radio", { name: "Range" }).click();
  const rangeValue = inspector(page).getByRole("textbox", { name: "Value" });
  await expect(rangeValue).toHaveValue("[150,600]");
  await demoArea(page).getByRole("slider").first().focus();
  await page.keyboard.press("ArrowRight");
  await expect(rangeValue).toHaveValue("[200,600]");
  expectCleanBrowser(watch);
});

test("callback aliases update artifact versions and link pill selection", async ({
  page,
}) => {
  const watch = watchBrowser(page);
  await gotoComponent(page, "artifact-panel");

  const version = inspector(page).getByRole("textbox", { name: "Version id" });
  await expect(version).toHaveValue("v1");
  await demoArea(page).getByRole("button", { name: "Next version" }).click();
  await expect(version).toHaveValue("v2");

  await gotoComponent(page, "link-pills");
  const activeKey = inspector(page).getByRole("textbox", { name: "Active key" });
  await expect(activeKey).toHaveValue("all");
  await demoArea(page)
    .getByRole("link", { name: /AI product/ })
    .click();
  await expect(activeKey).toHaveValue("ai");
  expectCleanBrowser(watch);
});

test("confirmation-card mirrors nested item edits in the inspector", async ({ page }) => {
  const watch = watchBrowser(page);
  await gotoComponent(page, "confirmation-card");

  const items = inspector(page).getByRole("textbox", { name: "Data items" });
  await expect.poll(async () => firstItemQuantity(await items.inputValue())).toBe(7);
  await demoArea(page).getByRole("button", { name: "Increase" }).click();
  await expect.poll(async () => firstItemQuantity(await items.inputValue())).toBe(8);

  await demoArea(page).getByRole("button", { name: "Remove Team dinner" }).click();
  await expect.poll(async () => itemCount(await items.inputValue())).toBe(3);
  expectCleanBrowser(watch);
});

test("text-field shares the search query in both directions", async ({ page }) => {
  const watch = watchBrowser(page);
  await gotoComponent(page, "text-field");

  const query = inspector(page).getByRole("textbox", { name: "Search query" });
  const search = demoArea(page).getByRole("searchbox").first();
  await search.fill("synced");
  await expect(query).toHaveValue("synced");

  await query.fill("panel edit");
  await expect(search).toHaveValue("panel edit");
  expectCleanBrowser(watch);
});

test("agent-composer mirrors controlled text, mode, and model values", async ({
  page,
}) => {
  const watch = watchBrowser(page);
  await gotoComponent(page, "agent-composer");

  const value = inspector(page).getByRole("textbox", { name: "Value" });
  await demoArea(page).locator("textarea").first().fill("hello agent");
  await expect(value).toHaveValue("hello agent");
  await expect(
    inspector(page).getByRole("textbox", { name: "Model", exact: true }),
  ).toHaveValue(/opus|sonnet|halo|haiku/);
  expectCleanBrowser(watch);
});

test("text-morph empty inspector text keeps the status cycle", async ({ page }) => {
  const watch = watchBrowser(page);
  await gotoComponent(page, "text-morph");

  const morph = demoArea(page).locator(".text-4xl").first();
  const text = inspector(page).getByRole("textbox", { name: "Text" });
  await expect(text).toHaveValue("");
  await expect(morph).not.toHaveText("");

  await demoArea(page).getByRole("button", { name: "Next status" }).click();
  await expect(text).not.toHaveValue("");

  await text.fill("");
  await expect(morph).not.toHaveText("");
  expectCleanBrowser(watch);
});
