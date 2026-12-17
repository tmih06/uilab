import { test, expect } from "@playwright/test";
import {
  demoArea,
  expectAriaReferences,
  expectCleanBrowser,
  gotoComponent,
  mockExternalServices,
  switchVariant,
  watchBrowser,
} from "./helpers";

test.beforeEach(async ({ page }) => {
  await mockExternalServices(page);
});

test.describe("popup and overlay primitives", () => {
  test("tooltip opens on hover and keyboard focus, then closes without orphaned references", async ({
    page,
  }) => {
    const watch = watchBrowser(page);
    await gotoComponent(page, "tooltip-hint");
    const trigger = demoArea(page).getByRole("button", { name: "Copy" });

    await expect(page.getByRole("tooltip")).toBeHidden();
    await trigger.hover();
    await expect(page.getByRole("tooltip")).toBeVisible();
    await page.mouse.move(0, 0);
    await expect(page.getByRole("tooltip")).toBeHidden();
    // Keyboard focus opens the tooltip too: tab forward until the trigger
    // holds focus (programmatic focus is not focus-visible).
    for (let attempt = 0; attempt < 40; attempt += 1) {
      if (await trigger.evaluate((el) => el === document.activeElement)) {
        break;
      }
      await page.keyboard.press("Tab");
    }
    await expect(trigger).toBeFocused();
    await expect(page.getByRole("tooltip").filter({ hasText: "Copy" })).toBeVisible();
    await expectAriaReferences(page);
    expectCleanBrowser(watch);
  });

  test("popover opens from its trigger, positions in the top layer and closes with Escape", async ({
    page,
  }) => {
    const watch = watchBrowser(page);
    await gotoComponent(page, "popover-panel");
    const trigger = demoArea(page).getByRole("button", { name: /Model details/ });

    await trigger.click();
    const popup = page.getByRole("dialog", { name: "opus-5.5" });
    await expect(popup.getByText("200k tokens")).toBeVisible();
    await expect(trigger).toHaveAttribute("aria-expanded", "true");
    const box = await popup.getByText("200k tokens").boundingBox();
    expect(box?.width).toBeGreaterThan(0);
    await page.keyboard.press("Escape");
    await expect(popup).toBeHidden();
    await expect(trigger).toBeFocused();
    await expectAriaReferences(page);
    expectCleanBrowser(watch);
  });

  test("color picker edits hex, channels and presets in its styled panel", async ({
    page,
  }) => {
    const watch = watchBrowser(page);
    await gotoComponent(page, "color-picker");
    const trigger = demoArea(page).getByRole("button", { name: /^Color:/ });

    await trigger.click();
    const popup = page.getByRole("dialog", { name: "Color" });
    await expect(popup).toBeVisible();
    const hexInput = popup.getByRole("textbox", { name: "Hex color" });
    await hexInput.fill("#ff0000");
    await hexInput.press("Enter");
    await expect(trigger).toHaveAttribute("aria-label", /#ff0000/i);

    await popup.getByRole("slider", { name: "Hue" }).focus();
    await page.keyboard.press("ArrowRight");
    await expect(trigger).not.toHaveAttribute("aria-label", /#ff0000/i);

    await popup.getByRole("button", { name: "Use #0f9f6e" }).click();
    await expect(trigger).toHaveAttribute("aria-label", /#0f9f6e/i);
    await page.keyboard.press("Escape");
    await expect(popup).toBeHidden();
    expectCleanBrowser(watch);
  });

  test("popover collision handling keeps its popup inside a narrow viewport", async ({
    page,
  }) => {
    const watch = watchBrowser(page);
    await page.setViewportSize({ width: 360, height: 560 });
    await gotoComponent(page, "popover-panel");
    const trigger = demoArea(page).getByRole("button", { name: /Model details/ });
    await trigger.click();

    const popup = page.getByRole("dialog", { name: "opus-5.5" });
    await expect(popup.getByText("200k tokens")).toBeVisible();
    const box = await popup.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.y).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(360);
    expect(box!.y + box!.height).toBeLessThanOrEqual(560);
    expectCleanBrowser(watch);
  });

  test("popover form close composition activates the correct custom button", async ({
    page,
  }) => {
    const watch = watchBrowser(page);
    await gotoComponent(page, "popover-panel");
    await switchVariant(page, "Form");
    await demoArea(page)
      .getByRole("button", { name: /Rename/ })
      .click();
    const form = page.locator("form");
    await expect(form.getByRole("textbox", { name: "Title" })).toBeVisible();
    await form.getByRole("button", { name: "Cancel" }).click();
    await expect(form.getByRole("textbox", { name: "Title" })).toBeHidden();
    expectCleanBrowser(watch);
  });

  test("dialog traps focus, closes with Escape and restores focus to its trigger", async ({
    page,
  }) => {
    const watch = watchBrowser(page);
    await gotoComponent(page, "modal-sheet");
    const trigger = demoArea(page).getByRole("button", { name: /Share/ }).first();

    await trigger.click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await expect(dialog).toHaveAttribute("aria-modal", "true");
    const focusedInDialog = await page.evaluate(
      () => document.activeElement?.closest('[role="dialog"]') !== null,
    );
    expect(focusedInDialog).toBe(true);

    for (let i = 0; i < 10; i += 1) {
      await page.keyboard.press("Tab");
      const inside = await page.evaluate(
        () => document.activeElement?.closest('[role="dialog"]') !== null,
      );
      expect(inside).toBe(true);
    }

    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
    await expectAriaReferences(page);
    expectCleanBrowser(watch);
  });

  test("sheet opens in the requested variant and its close button restores focus", async ({
    page,
  }) => {
    const watch = watchBrowser(page);
    await gotoComponent(page, "modal-sheet");
    await switchVariant(page, "Sheet");
    const trigger = demoArea(page).getByRole("button", { name: /history/i });
    await trigger.click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: /close/i }).click();
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
    expectCleanBrowser(watch);
  });

  test("menu opens, roves highlight with keyboard, typeahead selects and Escape restores focus", async ({
    page,
  }) => {
    const watch = watchBrowser(page);
    await gotoComponent(page, "action-menu");
    const trigger = demoArea(page).getByRole("button", { name: "Actions" }).first();

    await trigger.click();
    const menu = page.getByRole("menu");
    await expect(menu).toBeVisible();
    await page.keyboard.press("ArrowDown");
    await expect(page.locator("[data-highlighted]").first()).toBeVisible();
    await page.keyboard.type("copy");
    await expect(page.getByRole("menuitem", { name: /Copy/ })).toHaveAttribute(
      "data-highlighted",
      "",
    );
    await page.keyboard.press("Enter");
    await expect(menu).toBeHidden();

    // Reopen and verify Escape dismisses back to the trigger.
    await trigger.click();
    await expect(menu).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
    await expect(trigger).toBeFocused();
    expectCleanBrowser(watch);
  });

  test("select opens with keyboard, chooses an option and reflects the selection", async ({
    page,
  }) => {
    const watch = watchBrowser(page);
    await gotoComponent(page, "select-field");
    const trigger = page.getByRole("combobox").first();

    await trigger.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("listbox")).toBeVisible();
    await page.getByRole("option", { name: /sonnet-5.5/ }).click();
    await expect(trigger).toContainText("sonnet-5.5");
    await expect(page.getByRole("listbox")).toBeHidden();
    await expect(trigger).toBeFocused();
    await expectAriaReferences(page);
    expectCleanBrowser(watch);
  });

  test("combobox filters asynchronously, supports keyboard highlight and chooses a result", async ({
    page,
  }) => {
    const watch = watchBrowser(page);
    await gotoComponent(page, "select-field");
    await switchVariant(page, "Combobox");
    const input = page.getByRole("combobox").first();

    await input.click();
    await input.pressSequentially("linear", { delay: 20 });
    const option = page.getByRole("option", { name: /linear.create_issue/ });
    await expect(option).toBeVisible();
    await expect(page.getByRole("option")).toHaveCount(1);
    await page.keyboard.press("ArrowDown");
    await expect(option).toHaveAttribute("data-highlighted", "");
    await page.keyboard.press("Enter");
    await expect(input).toHaveValue(/linear.create_issue/);
    await expect(page.getByRole("listbox")).toBeHidden();
    expectCleanBrowser(watch);
  });
});
