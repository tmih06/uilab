import { test, expect } from "@playwright/test";
import {
  expectAriaReferences,
  openCommandPalette,
  expectCleanBrowser,
  gotoPage,
  gotoComponent,
  mockExternalServices,
  switchVariant,
  watchBrowser,
  demoArea,
  showRightToLeft,
} from "./helpers";

test.beforeEach(async ({ page }) => {
  await mockExternalServices(page);
});

test.describe("toast, command palette, site chrome and embedded controls", () => {
  test("toast variants morph, update promise state, run actions and dismiss accessibly", async ({
    page,
  }) => {
    const watch = watchBrowser(page);
    await gotoComponent(page, "toast");

    await demoArea(page).getByRole("button", { name: "Success" }).click();
    await expect(
      page.locator(".tst-title", { hasText: "Link copied" }).first(),
    ).toBeVisible();
    await demoArea(page).getByRole("button", { name: "Promise" }).click();
    await expect(page.locator(".tst-title", { hasText: "Saving…" })).toBeVisible();
    await expect(page.locator(".tst-title", { hasText: "Saved" })).toBeVisible({
      timeout: 3000,
    });

    await demoArea(page).getByRole("button", { name: "With action" }).click();
    await page.getByRole("button", { name: "Undo" }).click();
    await expect(page.locator(".tst-title", { hasText: "Restored" })).toBeVisible();

    await demoArea(page).getByRole("button", { name: "Error" }).click();
    await expect(page.locator(".tst-title", { hasText: "Couldn't send" })).toBeVisible();
    const before = await page.locator(".tst").count();
    expect(before).toBeGreaterThan(0);
    await page.getByRole("button", { name: "Dismiss notification" }).first().click();
    await expect.poll(() => page.locator(".tst").count()).toBeLessThan(before);
    await expectAriaReferences(page);
    expectCleanBrowser(watch);
  });

  test("held modes list and queue sticky and quick toasts", async ({ page }) => {
    const watch = watchBrowser(page);
    await gotoComponent(page, "toast");
    await switchVariant(page, "Behavior");

    await demoArea(page).getByRole("button", { name: "Held error" }).click();
    await demoArea(page).getByRole("button", { name: "Quick after held" }).click();
    await expect(page.locator(".tst-title", { hasText: "Couldn't send" })).toBeVisible();
    await expect(page.locator(".tst-title", { hasText: "Link copied" })).toBeVisible();
    expect(await page.locator(".tst").count()).toBe(2);

    await demoArea(page).getByRole("button", { name: "Dismiss all" }).click();
    await expect(page.locator(".tst")).toHaveCount(0);
    await demoArea(page).getByRole("radio", { name: "queue", exact: true }).click();
    await demoArea(page).getByRole("button", { name: "Held error" }).click();
    await demoArea(page).getByRole("button", { name: "Quick after held" }).click();
    await expect(page.locator(".tst-title", { hasText: "Couldn't send" })).toBeVisible();
    await expect(page.locator(".tst-title", { hasText: "Link copied" })).toHaveCount(0);

    // Scope to the toast itself: the demo also renders its own dismiss buttons.
    await page
      .locator(".tst")
      .getByRole("button", { name: "Dismiss notification" })
      .click();
    await expect(page.locator(".tst-title", { hasText: "Link copied" })).toBeVisible({
      timeout: 3000,
    });
    expectCleanBrowser(watch);
  });

  test("toast playground restyles samples and generates ding configuration", async ({
    page,
  }) => {
    const watch = watchBrowser(page);
    await gotoComponent(page, "toast");
    await switchVariant(page, "Playground");

    const output = page.locator(".uilab-toast-playground pre");
    await expect(output).toContainText("position: 'top-center'");
    await expect(output).toContainText("held: 'replace'");
    await demoArea(page).getByRole("button", { name: "Next toast" }).click();
    await expect(page.locator(".tst-title", { hasText: "Changes saved" })).toBeVisible();

    await demoArea(page).getByRole("radio", { name: "Filled" }).click();
    await demoArea(page).getByRole("radio", { name: "Heart" }).click();
    await demoArea(page).getByRole("radio", { name: "Bouncy" }).click();
    await demoArea(page).getByRole("button", { name: "Brand" }).click();
    await expect(output).toContainText("--tst-bg: #1e3a8a");
    await expect(output).toContainText("--tst-radius: 8px");
    await expect(output).toContainText("icons: { success:");
    await expect(output).toContainText("springs:");

    await demoArea(page).getByRole("button", { name: "Next toast" }).click();
    await expect(page.locator(".tst-title", { hasText: "Payment failed" })).toBeVisible();
    await expect(page.locator('.tst[data-type="error"]')).toBeVisible();
    expectCleanBrowser(watch);
  });

  test("toast actions support secondary and asynchronous action behavior", async ({
    page,
  }) => {
    const watch = watchBrowser(page);
    await gotoComponent(page, "toast");
    await switchVariant(page, "Actions");

    await demoArea(page).getByRole("button", { name: "Two buttons" }).click();
    await expect(page.getByRole("button", { name: "Reload" })).toBeVisible();
    await page.getByRole("button", { name: "Later" }).click();
    await expect(
      page.locator(".tst-title", { hasText: "Remind me later" }),
    ).toBeVisible();

    await demoArea(page).getByRole("button", { name: "Async retry" }).click();
    await page.getByRole("button", { name: "Retry", exact: true }).click();
    await expect(
      page.locator(".tst-title", { hasText: "Couldn't reach linear" }),
    ).toHaveCount(0);
    await expect(
      page.locator(".tst-title", { hasText: "Retrying upload…" }),
    ).toBeVisible();
    await expect(page.locator(".tst-title", { hasText: "Upload recovered" })).toBeVisible(
      {
        timeout: 3000,
      },
    );
    expectCleanBrowser(watch);
  });

  test("toast progress updates in place and promise errors use dynamic messages", async ({
    page,
  }) => {
    const watch = watchBrowser(page);
    await gotoComponent(page, "toast");
    await switchVariant(page, "Progress");

    await demoArea(page).getByRole("button", { name: "Manual progress" }).click();
    await expect(
      page.locator(".tst-title", { hasText: "Uploading photo…" }),
    ).toBeVisible();
    await expect(page.locator(".tst-progress")).toBeVisible();
    await expect(page.locator(".tst-title", { hasText: "Photo uploaded" })).toBeVisible({
      timeout: 4000,
    });
    await expect(page.locator(".tst-progress")).toHaveCount(0);

    await demoArea(page).getByRole("button", { name: "Promise error" }).click();
    await expect(
      page.locator(".tst-title", { hasText: "Could not save: offline" }),
    ).toBeVisible({ timeout: 3000 });
    expectCleanBrowser(watch);
  });

  test("toast hover pauses auto-dismissal and leaving resumes it", async ({ page }) => {
    const watch = watchBrowser(page);
    await gotoComponent(page, "toast");

    await demoArea(page).getByRole("button", { name: "Success" }).click();
    const copied = page.locator(".tst", { hasText: "Link copied" });
    await expect(copied).toBeVisible();
    await copied.hover();
    await page.waitForTimeout(4300);
    await expect(copied).toBeVisible();
    await page.mouse.move(0, 0);
    await expect(copied).toBeHidden({ timeout: 6000 });
    expectCleanBrowser(watch);
  });

  test("progress and meter expose accessible value semantics", async ({ page }) => {
    const watch = watchBrowser(page);
    await gotoComponent(page, "progress-bar");

    const upload = page.getByRole("progressbar", { name: "Upload" });
    await expect(upload).toHaveAttribute("aria-valuemin", "0");
    await expect(upload).toHaveAttribute("aria-valuemax", "100");
    await expect(upload).toHaveAttribute("aria-valuetext", /%$/);
    await expect
      .poll(async () => Number(await upload.getAttribute("aria-valuenow")))
      .toBeGreaterThanOrEqual(20);

    const requests = page.getByRole("meter", { name: "Requests left" });
    await expect(requests).toHaveAttribute("aria-valuenow", "82");
    await expect(requests).toHaveAttribute("aria-valuemin", "0");
    await expect(requests).toHaveAttribute("aria-valuemax", "100");
    const output = page.getByRole("meter", { name: "Output tokens" });
    await expect(output).toHaveAttribute("aria-valuenow", "4");
    await expectAriaReferences(page);
    expectCleanBrowser(watch);
  });

  test("command palette opens with Ctrl+K, filters, keyboard-selects and navigates", async ({
    page,
  }) => {
    const watch = watchBrowser(page);
    await gotoPage(page, "/", { waitUntil: "domcontentloaded" });
    await expect(page.locator("main")).toBeVisible();

    await openCommandPalette(page);
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    const input = dialog.getByRole("combobox", { name: /search components and docs/i });
    await expect(input).toBeFocused();
    await input.fill("tool approval");
    const result = page.getByRole("option", { name: /Tool Approval Queue/ });
    await expect(result).toBeVisible();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/components\/tool-approval-queue/);
    expectCleanBrowser(watch);
  });

  test("command palette closes with Escape and preserves empty state behavior", async ({
    page,
  }) => {
    const watch = watchBrowser(page);
    await gotoPage(page, "/", { waitUntil: "domcontentloaded" });
    await openCommandPalette(page);
    const dialog = page.getByRole("dialog");
    const input = dialog.getByRole("combobox", { name: /search components and docs/i });
    await input.fill("zzzz-no-such-component");
    await expect(page.getByText("No results.")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(input).toHaveValue("");
    await expect(dialog).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    expectCleanBrowser(watch);
  });

  test("command palette finds multi-word queries whose words are not adjacent", async ({
    page,
  }) => {
    const watch = watchBrowser(page);
    await gotoPage(page, "/", { waitUntil: "domcontentloaded" });
    await openCommandPalette(page);
    const dialog = page.getByRole("dialog");
    const input = dialog.getByRole("combobox", { name: /search components and docs/i });
    await input.fill("tool queue");
    const result = page.getByRole("option", { name: /Tool Approval Queue/ });
    await expect(result).toBeVisible();
    await result.click();
    await expect(page).toHaveURL(/\/components\/tool-approval-queue/);
    expectCleanBrowser(watch);
  });

  test("command palette category pills filter groups and keep search focus", async ({
    page,
  }) => {
    const watch = watchBrowser(page);
    await gotoPage(page, "/", { waitUntil: "domcontentloaded" });
    await openCommandPalette(page);
    const dialog = page.getByRole("dialog");
    const input = dialog.getByRole("combobox", { name: /search components and docs/i });
    await expect(input).toBeFocused();

    await dialog.getByRole("button", { name: /Tools & Approvals/ }).click();
    await expect(input).toBeFocused();
    await expect(page.getByRole("option", { name: /Tool Approval Queue/ })).toBeVisible();
    await expect(page.getByRole("option", { name: /Action Button/ })).toHaveCount(0);

    // The token search then narrows inside the chosen category.
    await input.fill("call block");
    await expect(page.getByRole("option", { name: /Tool Call Block/ })).toBeVisible();
    await expect(page.getByRole("option", { name: /Tool Approval Queue/ })).toHaveCount(
      0,
    );
    expectCleanBrowser(watch);
  });

  test("command palette marks the current component and scrolls it into view", async ({
    page,
  }) => {
    const watch = watchBrowser(page);
    await gotoPage(page, "/components/tool-approval-queue", {
      waitUntil: "domcontentloaded",
    });
    await openCommandPalette(page);
    await expect(page.getByRole("dialog")).toBeVisible();
    const current = page.getByRole("option", { name: /Tool Approval Queue/ });
    await expect(current).toContainText("Current");
    // Tool Approval Queue sits past the first screenful of the list, so
    // being inside the dialog box proves the open-time scroll happened.
    const boxes = await page.evaluate(() => {
      const dialogBox = document
        .querySelector('[role="dialog"]')
        ?.getBoundingClientRect();
      const optionBox = document
        .querySelector('[data-current="true"]')
        ?.getBoundingClientRect();
      return {
        dialog: dialogBox
          ? { top: dialogBox.top, bottom: dialogBox.bottom }
          : { top: 0, bottom: 0 },
        option: optionBox
          ? { top: optionBox.top, bottom: optionBox.bottom }
          : { top: -1, bottom: -1 },
      };
    });
    expect(boxes.option.top).toBeGreaterThanOrEqual(boxes.dialog.top);
    expect(boxes.option.bottom).toBeLessThanOrEqual(boxes.dialog.bottom);
    expectCleanBrowser(watch);
  });

  test("phone site header search trigger shows only its icon, keeps its accessible name, with nothing overflowing", async ({
    page,
  }) => {
    const watch = watchBrowser(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await gotoPage(page, "/", { waitUntil: "domcontentloaded" });
    const trigger = page.locator("header button[aria-keyshortcuts]");
    await expect(trigger).toBeVisible();

    const measure = () =>
      trigger.evaluate((el) => {
        const box = el.getBoundingClientRect();
        const overflowing: Array<string> = [];
        for (const node of el.querySelectorAll("*")) {
          const rect = node.getBoundingClientRect();
          if (rect.width === 0 || rect.height === 0) {
            continue;
          }
          if (
            rect.left < box.left - 1 ||
            rect.right > box.right + 1 ||
            rect.top < box.top - 1 ||
            rect.bottom > box.bottom + 1
          ) {
            overflowing.push(
              `${node.tagName.toLowerCase()}: ${Math.round(rect.width)}x${Math.round(rect.height)}`,
            );
          }
        }
        return {
          width: box.width,
          scrollWidth: el.scrollWidth,
          clientWidth: el.clientWidth,
          visibleText: ("innerText" in el ? el.innerText : "").trim(),
          overflowing,
        };
      });

    // At 390px the label and the Ctrl+K chip must both be gone: the header
    // has no @container ancestor, so the hiding cannot rely on one alone.
    const phone = await measure();
    expect(phone.visibleText).toBe("");
    expect(phone.width).toBeLessThanOrEqual(40);
    expect(phone.overflowing).toEqual([]);
    expect(phone.scrollWidth).toBeLessThanOrEqual(phone.clientWidth);
    // The hidden label still names the button, so it stays findable by role.
    await expect(trigger).toHaveAccessibleName(/Search/);
    await expect(page.getByRole("button", { name: /Search/ }).first()).toBeVisible();

    // The full trigger (label plus shortcut chip) is back at desktop width.
    await page.setViewportSize({ width: 1280, height: 800 });
    const desktop = await measure();
    expect(desktop.visibleText).toMatch(/Search/);
    expect(desktop.overflowing).toEqual([]);
    await expect(trigger).toHaveAccessibleName(/Search/);
    expectCleanBrowser(watch);
  });

  test("mobile navigation dialog traps focus and closes from its explicit button", async ({
    page,
  }) => {
    const watch = watchBrowser(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await gotoPage(page, "/", { waitUntil: "domcontentloaded" });
    const trigger = page.getByRole("button", { name: /menu|navigation/i }).first();
    await trigger.click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    const inside = await page.evaluate(
      () => document.activeElement?.closest('[role="dialog"]') !== null,
    );
    expect(inside).toBe(true);
    await page.getByRole("button", { name: "Close navigation" }).click();
    await expect(dialog).toBeHidden();
    expectCleanBrowser(watch);
  });

  test("mobile navigation drawer filters components from its search field", async ({
    page,
  }) => {
    const watch = watchBrowser(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await gotoPage(page, "/", { waitUntil: "domcontentloaded" });
    await page
      .getByRole("button", { name: /menu|navigation/i })
      .first()
      .click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();

    const filter = dialog.getByLabel("Filter navigation", { exact: true });
    await filter.fill("inbox");
    await expect(dialog.getByRole("link", { name: /Inbox Cleanup/ })).toBeVisible();
    await expect(dialog.getByRole("link", { name: /Action Button/ })).toHaveCount(0);

    await filter.fill("zzzz-no-such-component");
    await expect(dialog.getByText(/No results for/)).toBeVisible();

    await dialog.getByRole("button", { name: "Clear filter" }).click();
    await expect(
      dialog.getByRole("link", { name: /Action Button/ }).first(),
    ).toBeAttached();
    expectCleanBrowser(watch);
  });

  test("embedded voice picker opens, keyboard-selects and keeps its accessible name current", async ({
    page,
  }) => {
    const watch = watchBrowser(page);
    await gotoComponent(page, "voice-session");
    const picker = page.getByRole("combobox").first();
    const nameBefore = await picker.getAttribute("aria-label");
    await picker.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("listbox")).toBeVisible();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    await expect(page.getByRole("listbox")).toBeHidden();
    const nameAfter = await picker.getAttribute("aria-label");
    expect(nameAfter).toBeTruthy();
    expect(nameAfter).not.toBe(nameBefore);
    expectCleanBrowser(watch);
  });

  test("embedded tone and clause pickers expose listbox behavior inside product compositions", async ({
    page,
  }) => {
    const watch = watchBrowser(page);
    for (const slug of ["tone-rewrite", "clause-playbook"]) {
      await gotoComponent(page, slug);
      const picker = page.getByRole("combobox").first();
      await picker.click();
      await expect(page.getByRole("listbox")).toBeVisible();
      const firstOption = page.getByRole("option").first();
      await expect(firstOption).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(page.getByRole("listbox")).toBeHidden();
    }
    expectCleanBrowser(watch);
  });

  test("server HTML contains interactive semantics before hydration and hydrates into an operable control", async ({
    page,
    request,
  }) => {
    const watch = watchBrowser(page);
    const response = await request.get("/components/segmented-control");
    const html = await response.text();
    expect(html).toContain('role="radiogroup"');
    expect(html).toContain('aria-checked="true"');

    await gotoPage(page, "/components/segmented-control", {
      waitUntil: "domcontentloaded",
    });
    const act = page.getByRole("radio", { name: "Act" });
    await act.click();
    await expect(act).toHaveAttribute("aria-checked", "true");
    expectCleanBrowser(watch);
  });

  test("RTL selection controls preserve physical layout direction and reverse keyboard movement", async ({
    page,
  }) => {
    const watch = watchBrowser(page);
    await gotoComponent(page, "choice-controls");
    await showRightToLeft(page);
    const group = demoArea(page).getByRole("radiogroup").last();
    await expect(group.locator("xpath=ancestor::*[@dir][1]")).toHaveAttribute(
      "dir",
      "rtl",
    );

    const medium = group.getByRole("radio").nth(1);
    await medium.click();
    await page.keyboard.press("ArrowLeft");
    await expect(group.getByRole("radio").nth(2)).toHaveAttribute("aria-checked", "true");
    await page.keyboard.press("ArrowRight");
    await expect(medium).toHaveAttribute("aria-checked", "true");
    expectCleanBrowser(watch);
  });
});
