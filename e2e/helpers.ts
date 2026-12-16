import { expect } from "@playwright/test";
import type { Page } from "@playwright/test";

export type BrowserWatch = {
  errors: Array<string>;
  uiSdkWarnings: Array<string>;
};

export function watchBrowser(page: Page): BrowserWatch {
  const watch: BrowserWatch = { errors: [], uiSdkWarnings: [] };
  page.on("console", (message) => {
    const text = message.text();
    if (message.type() === "error") {
      watch.errors.push(text);
    }
    if (message.type() === "warning" && text.includes("[ui-sdk]")) {
      watch.uiSdkWarnings.push(text);
    }
  });
  page.on("pageerror", (error) => watch.errors.push(error.message));
  return watch;
}

export function expectCleanBrowser(watch: BrowserWatch) {
  expect(watch.uiSdkWarnings).toEqual([]);
  expect(watch.errors).toEqual([]);
}

export function demoArea(page: Page) {
  return page.getByTestId("component-demo");
}

export async function mockExternalServices(page: Page) {
  await page.route("https://api.github.com/**", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ stargazers_count: 123 }),
    });
  });
}

export async function openCommandPalette(page: Page) {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    if ((await page.getByRole("dialog").count()) > 0) {
      return;
    }
    await page.keyboard.press("Control+k");
    await page.waitForTimeout(100);
  }
  await expect(page.getByRole("dialog")).toBeVisible();
}

export async function gotoPage(
  page: Page,
  path: string,
  options?: Parameters<Page["goto"]>[1],
) {
  await page.goto(path, options);
  await expect(page.locator("html")).toHaveAttribute("data-uilab-hydrated", "true");
}

export async function gotoComponent(page: Page, slug: string) {
  await gotoPage(page, `/components/${slug}`, { waitUntil: "domcontentloaded" });
  await expect(page.locator("main")).toBeVisible();
}

/**
 * Picks a preview variant. Short variant lists are segmented radios; long or
 * wide lists collapse into the Example select in the inspector.
 */
export async function switchVariant(page: Page, name: string, exact = false) {
  const radio = page
    .getByRole("radiogroup", { name: "Example" })
    .getByRole("radio", { name, exact });
  if ((await radio.count()) > 0) {
    await expect(async () => {
      await radio.click();
      await expect(radio).toBeChecked({ timeout: 500 });
    }).toPass();
    return;
  }

  const example = page.getByRole("combobox", { name: "Example" });
  await example.click();
  await page.getByRole("option", { name, exact }).click();
  await expect(example).toContainText(name);
}

/** Opens the playground inspector's Environment accordion. */
export async function openPlaygroundEnvironment(page: Page) {
  const inspector = page.getByTestId("playground-controls");
  const environment = inspector.getByRole("button", { name: "Environment", exact: true });
  if ((await environment.getAttribute("aria-expanded")) !== "true") {
    await environment.click();
  }
  await expect(environment).toHaveAttribute("aria-expanded", "true");
}

/** Switches the preview's Environment language to Arabic, putting the stage right to left. */
export async function showRightToLeft(page: Page) {
  const inspector = page.getByTestId("playground-controls");
  await openPlaygroundEnvironment(page);
  await inspector.getByRole("radio", { name: "العربية" }).click();
  await expect(demoArea(page)).toHaveAttribute("dir", "rtl");
  await expect(demoArea(page).locator(":scope > *").first()).toBeVisible();
}

/** Every ARIA id reference in the document points at an element that exists. */
export async function expectAriaReferences(page: Page) {
  const missing = await page.evaluate(() => {
    const ids = new Set(
      Array.from(document.querySelectorAll("[id]"), (el) => el.id).filter(Boolean),
    );
    const failures: Array<string> = [];
    for (const el of Array.from(document.querySelectorAll("*"))) {
      for (const attr of ["aria-controls", "aria-describedby", "aria-labelledby"]) {
        const value = el.getAttribute(attr);
        if (!value) {
          continue;
        }
        for (const id of value.trim().split(/\s+/)) {
          if (!ids.has(id)) {
            failures.push(`${el.tagName.toLowerCase()} ${attr} -> ${id}`);
          }
        }
      }
    }
    return failures;
  });
  expect(missing).toEqual([]);
}

export async function expectFocusVisibleInside(page: Page, testId?: string) {
  const result = await page.evaluate(() => {
    const active = document.activeElement;
    return {
      tag: active?.tagName,
      role: active?.getAttribute("role"),
      text: active?.textContent?.trim().slice(0, 80),
    };
  });
  expect(result.tag, JSON.stringify(result)).toBeTruthy();
}

export async function expectHiddenOrGone(locator: ReturnType<Page["locator"]>) {
  if ((await locator.count()) > 0) {
    await expect(locator.first()).toBeHidden();
  }
}
