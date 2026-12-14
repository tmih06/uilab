import { test, expect } from "@playwright/test";
import {
  expectAriaReferences,
  openCommandPalette,
  expectCleanBrowser,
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

    await page.getByRole("button", { name: "Success" }).click();
    await expect(
      page.locator(".tst-title", { hasText: "Link copied" }).first(),
    ).toBeVisible();
    await page.getByRole("button", { name: "Promise" }).click();
    await expect(page.locator(".tst-title", { hasText: "Saving…" })).toBeVisible();
    await expect(page.locator(".tst-title", { hasText: "Saved" })).toBeVisible({
      timeout: 3000,
    });

    await page.getByRole("button", { name: "With action" }).click();
    await page.getByRole("button", { name: "Undo" }).click();
    await expect(page.locator(".tst-title", { hasText: "Restored" })).toBeVisible();

    await page.getByRole("button", { name: "Error" }).click();
    await expect(page.locator(".tst-title", { hasText: "Couldn't send" })).toBeVisible();
    const before = await page.locator(".tst").count();
    expect(before).toBeGreaterThan(0);
    await page.getByRole("button", { name: "Dismiss notification" }).first().click();
    await expect.poll(() => page.locator(".tst").count()).toBeLessThan(before);
    await expectAriaReferences(page);
    expectCleanBrowser(watch);
  });

  test("held error and action toasts share ding's list without duplication", async ({
    page,
  }) => {
    const watch = watchBrowser(page);
    await gotoComponent(page, "toast");
    await switchVariant(page, "Actions");

    await page.getByRole("button", { name: "Success" }).click();
    await expect(
      page.locator(".tst-title", { hasText: "Link copied" }).first(),
    ).toBeVisible({ timeout: 2000 });
    for (const name of ["Error", "With action"]) {
      await page.getByRole("button", { name }).click();
    }
    await expect(page.locator(".tst-title", { hasText: "Chat archived" })).toBeVisible({
      timeout: 3000,
    });
    await expect(
      page.locator(".tst-title", { hasText: "Couldn't reach linear" }),
    ).toBeVisible({ timeout: 4000 });
    // The later held toast takes over the quick success toast; the two held
    // toasts stay visible in one list.
    await expect(page.locator(".tst-title", { hasText: "Link copied" })).toHaveCount(0);
    expect(await page.locator(".tst").count()).toBe(2);
    expectCleanBrowser(watch);
  });

  test.fixme("toast hover pauses auto-dismissal and leaving resumes it", async ({
    page,
  }) => {
    const watch = watchBrowser(page);
    await gotoComponent(page, "toast");

    await page.getByRole("button", { name: "With action" }).click();
    const deleted = page.locator(".tst-title", {
      hasText: "Message deleted",
    });
    await expect(deleted).toBeVisible();
    await page.getByRole("region", { name: "Notifications" }).hover();
    await page.waitForTimeout(4300);
    await expect(deleted).toBeVisible();
    await page.mouse.move(0, 0);
    await expect(deleted).toBeHidden({ timeout: 6000 });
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
    await page.goto("/", { waitUntil: "domcontentloaded" });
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
    await page.goto("/", { waitUntil: "domcontentloaded" });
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

  test("mobile navigation dialog traps focus and closes from its explicit button", async ({
    page,
  }) => {
    const watch = watchBrowser(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/", { waitUntil: "domcontentloaded" });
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

    await page.goto("/components/segmented-control", { waitUntil: "domcontentloaded" });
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
