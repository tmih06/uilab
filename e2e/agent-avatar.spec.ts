import { expect, test } from "@playwright/test";
import {
  demoArea,
  expectCleanBrowser,
  gotoComponent,
  mockExternalServices,
  switchVariant,
  watchBrowser,
} from "./helpers";

test.beforeEach(async ({ page }) => {
  await mockExternalServices(page);
});

test("the playground pins and frames every Winkfold character", async ({ page }) => {
  const watch = watchBrowser(page);
  await gotoComponent(page, "agent-avatar");
  const demo = demoArea(page);
  const avatar = demo.locator("svg[data-wf-id]").first();

  await expect(demo.getByText("Winkfold playground")).toBeVisible();
  await expect(avatar).toHaveAttribute("data-wf-pack", "doodles");

  await demo.getByLabel("Avatar").click();
  await expect(page.getByRole("option")).toHaveCount(119);
  await page.keyboard.press("Escape");

  await demo.getByLabel("Pack").click();
  await page.getByRole("option", { name: "Blocks" }).click();
  await expect(avatar).toHaveAttribute("data-wf-pack", "blocks");

  await demo.getByLabel("Avatar").click();
  await demo.getByLabel("Avatar").fill("bright");
  await page.getByRole("option", { name: /Bright Eyed/ }).click();
  await expect(avatar).toHaveAttribute("data-wf-id", "blocks/bright-eyed");
  await expect(demo).toContainText("Bright Eyed");

  await demo.getByLabel("Shape").click();
  await page.getByRole("option", { name: "Square", exact: true }).click();
  await expect(avatar).toHaveAttribute("data-wf-shape", "square");

  await demo.getByLabel("Motion").click();
  await page.getByRole("option", { name: "Off", exact: true }).click();
  await expect(avatar).toHaveAttribute("data-wf-motion", "off");

  await demo.getByLabel("Status badge").click();
  await page.getByRole("option", { name: "Online", exact: true }).click();
  await expect(avatar).toHaveAttribute("aria-label", "Maria Mitchell, online");

  await demo.getByLabel("Title").click();
  await page.getByRole("option", { name: "Custom", exact: true }).click();
  await demo.getByLabel("Custom title").fill("Captain Wink");
  await expect(avatar).toHaveAttribute("aria-label", "Captain Wink, online");
  await expect(avatar.locator("title")).toHaveText("Captain Wink");

  await demo
    .getByLabel("Photo URL")
    .fill(
      "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1 1'%3E%3Crect width='1' height='1' fill='%23f00'/%3E%3C/svg%3E",
    );
  await demo.getByLabel("Photo alt").fill("Mitchell portrait");
  await expect(demo.locator("img[data-wf-image]")).toHaveAttribute(
    "alt",
    "Mitchell portrait",
  );

  expectCleanBrowser(watch);
});

test("the group variant stacks Winkfold avatars without browser warnings", async ({
  page,
}) => {
  const watch = watchBrowser(page);
  await gotoComponent(page, "agent-avatar");
  await switchVariant(page, "Group");
  const demo = demoArea(page);

  await expect(demo.locator("svg[data-wf-id]")).toHaveCount(7);
  await expect(demo.getByText("+2")).toBeVisible();
  await expect(demo.locator("svg[data-wf-id] title")).toHaveCount(0);

  const nestedFocusable = await demo.evaluate((root) => {
    const focusable =
      'a[href],button,input,select,textarea,[tabindex]:not([tabindex="-1"])';
    return Array.from(root.querySelectorAll(focusable)).filter((element) =>
      element.parentElement?.closest(focusable),
    ).length;
  });
  expect(nestedFocusable).toBe(0);

  let activeLabel = "";
  for (let i = 0; i < 10; i += 1) {
    await page.keyboard.press("Tab");
    activeLabel = await page.evaluate(
      () => document.activeElement?.getAttribute("aria-label") ?? "",
    );
    if (activeLabel === "i18n-agent, working") {
      break;
    }
  }
  expect(activeLabel).toBe("i18n-agent, working");
  await expect(
    page.locator('[role="tooltip"]:visible', { hasText: "i18n-agent" }).first(),
  ).toBeVisible();

  await page.evaluate(() => {
    const svg = document.querySelector(
      '[data-testid="component-demo"] span[role="button"] svg[data-wf-id]',
    );
    if (!svg) {
      return;
    }
    new MutationObserver(() => {
      if (svg.getAttribute("data-wf-pop") === "true") {
        document.body.setAttribute("data-group-avatar-pop", "true");
      }
    }).observe(svg, { attributes: true, attributeFilter: ["data-wf-pop"] });
  });
  await page.keyboard.press("Enter");
  await expect(page.locator("body")).toHaveAttribute("data-group-avatar-pop", "true");

  expectCleanBrowser(watch);
});
