import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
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

const shell = (page: Page) => demoArea(page).locator("[data-shell]").first();

async function openPreview(page: Page, slug: string) {
  await page.locator(`#content ul.grid > li > a[href="/components/${slug}"]`).click();
  const dialog = page.getByRole("dialog").first();
  await expect(shell(page)).toBeVisible();
  return dialog;
}

/** What scripts and styles inside the preview are told about motion. */
const motionSignals = (page: Page) =>
  page.evaluate(() => ({
    prefers: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    marked:
      document
        .querySelector('[data-testid="component-demo"]')
        ?.getAttribute("data-motion") ?? null,
  }));

const background = (page: Page, selector: string) =>
  page
    .locator(selector)
    .first()
    .evaluate((el) => getComputedStyle(el).backgroundColor);

test("the preview's theme toggle leaves the page alone", async ({ page }) => {
  const watch = watchBrowser(page);
  await gotoPage(page, "/", { waitUntil: "domcontentloaded" });
  const dialog = await openPreview(page, "surface");
  const body = await background(page, "body");
  const stage = '[role="dialog"] [data-flight="media"]';
  const dark = await background(page, stage);

  await dialog.getByRole("button", { name: "Toggle preview theme" }).click();
  await expect.poll(() => background(page, stage)).not.toBe(dark);
  await expect(page.locator("html")).toHaveClass(/dark/);
  expect(await background(page, "body")).toBe(body);

  await dialog.getByRole("button", { name: "Toggle preview theme" }).click();
  await expect.poll(() => background(page, stage)).toBe(dark);

  // The next preview follows the page again.
  await dialog.getByRole("button", { name: "Toggle preview theme" }).click();
  await dialog.getByRole("button", { name: "Close preview" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await openPreview(page, "surface");
  expect(await background(page, stage)).toBe(dark);
  expectCleanBrowser(watch);
});

test("the preview shows and copies the command for each package manager", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await gotoPage(page, "/", { waitUntil: "domcontentloaded" });
  const dialog = await openPreview(page, "surface");
  const clipboard = () => page.evaluate(() => navigator.clipboard.readText());
  const command = dialog.getByRole("region", { name: "Install" }).getByRole("tabpanel");
  const copy = command.getByRole("button", { name: "Copy to clipboard" });

  await expect(command).toContainText("pnpm dlx shadcn@latest add");
  await dialog.getByRole("tab", { name: "bun" }).click();
  await expect(command).toContainText("bunx --bun shadcn@latest add");
  await copy.click();
  await expect
    .poll(clipboard)
    .toMatch(/^bunx --bun shadcn@latest add \S+\/r\/surface\.json$/);
  await dialog.getByRole("button", { name: "Copy usage" }).click();
  await expect.poll(clipboard).toContain('from "@/components/ui/surface"');

  // The next preview opens on the manager last picked.
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await openPreview(page, "surface");
  await expect(page.getByRole("tab", { name: "bun" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
});

/** Freezes new animations so tests can inspect an exact middle, then finish them. */
const pauseAnimations = (page: Page) =>
  page.evaluate(() => {
    const { animate } = Element.prototype;
    Element.prototype.animate = function controlled(this: Element, ...args) {
      const animation = animate.apply(this, args);
      animation.pause();
      return animation;
    };
  });

const advanceAnimations = (page: Page, ms: number) =>
  page.evaluate((time) => {
    for (const animation of document.getAnimations()) {
      if (animation.playState === "paused") {
        const current =
          typeof animation.currentTime === "number" ? animation.currentTime : 0;
        animation.currentTime = current + time;
      }
    }
  }, ms);

const finishAnimations = (page: Page) =>
  page.evaluate(() => {
    for (const animation of document.getAnimations()) {
      if (animation.playState !== "paused") {
        continue;
      }
      try {
        animation.finish();
      } catch {
        animation.cancel();
      }
    }
  });

test.describe("motion", () => {
  test.use({
    reducedMotion: "no-preference",
    contextOptions: { reducedMotion: "no-preference" },
  });

  test("Reduced tries the reduced mode on this preview only", async ({ page }) => {
    const watch = watchBrowser(page);
    await gotoPage(page, "/components/surface", { waitUntil: "domcontentloaded" });
    await expect(shell(page)).toBeVisible();
    expect(await motionSignals(page)).toEqual({ prefers: false, marked: null });

    // Motion lives on the panel's Preview tab now.
    const panel = page.getByTestId("playground-controls");
    await panel.getByRole("tab", { name: "Preview", exact: true }).click();
    await panel.getByRole("radio", { name: "Reduced" }).click();
    expect(await motionSignals(page)).toEqual({ prefers: true, marked: "reduced" });
    // The panel's Theme group also has a "System"; Motion is the grouping that matters here.
    await panel
      .getByRole("radiogroup", { name: "Motion" })
      .getByRole("radio", { name: "System" })
      .click();
    expect(await motionSignals(page)).toEqual({ prefers: false, marked: null });
    expectCleanBrowser(watch);
  });

  test("closing a preview undoes reduced motion", async ({ page }) => {
    await gotoPage(page, "/", { waitUntil: "domcontentloaded" });
    const dialog = await openPreview(page, "surface");
    await dialog.getByRole("radio", { name: "Reduced" }).click();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    expect((await motionSignals(page)).prefers).toBe(false);
  });

  for (const variant of ["Layers", "Headers"]) {
    test(`changing width morphs ${variant} as one, staying centred`, async ({ page }) => {
      const watch = watchBrowser(page);
      await gotoPage(page, "/", { waitUntil: "domcontentloaded" });
      const dialog = await openPreview(page, "surface");
      await page.waitForTimeout(700);
      await dialog.getByRole("radio", { name: variant }).click();
      await expect(page.locator("[data-morph-layer]")).toHaveCount(0);

      // Each surface's width, and how far its middle is from the stage's.
      const surfaces = () =>
        demoArea(page).evaluate((stage) => {
          const room = stage.parentElement;
          const outer = (room ?? stage).getBoundingClientRect();
          // How far a box's middle is from the room's.
          const offCentre = ({ left, width }: DOMRect) =>
            Math.round(Math.abs(left + width / 2 - (outer.left + outer.width / 2)));
          return {
            morphing: room?.getAnimations().some((a) => a.id === "preview-morph"),
            shells: [...stage.querySelectorAll<HTMLElement>("[data-shell]")].map(
              (shell) => ({
                width: shell.offsetWidth,
                off: offCentre(shell.getBoundingClientRect()),
              }),
            ),
          };
        });
      const full = (await surfaces()).shells[0].width;
      await pauseAnimations(page);

      for (const name of ["Phone", "Full"]) {
        await dialog.getByRole("radio", { name }).click();
        await expect.poll(async () => (await surfaces()).morphing).toBe(true);
        await advanceAnimations(page, 210);
        const between = await surfaces();
        expect(between.morphing).toBe(true);
        const widths = new Set(between.shells.map((shell) => shell.width));
        expect(widths.size).toBe(1);
        expect(Math.max(...between.shells.map((shell) => shell.off))).toBeLessThan(2);
        if (name === "Phone") {
          expect([...widths][0]).toBeLessThan(full);
        }
        await finishAnimations(page);
        await expect.poll(async () => (await surfaces()).morphing).toBe(false);
      }
      expect((await surfaces()).shells[0].width).toBe(full);
      expectCleanBrowser(watch);
    });
  }

  test("one frame clones itself into three, and they close up again", async ({
    page,
  }) => {
    await gotoPage(page, "/", { waitUntil: "domcontentloaded" });
    const dialog = await openPreview(page, "surface");
    await page.waitForTimeout(700);
    const original = await shell(page).boundingBox();
    await pauseAnimations(page);
    const copies = page.locator("[data-morph-layer] > [data-shell]");
    const tops = () =>
      copies.evaluateAll((all) =>
        all.map((copy) => Math.round(copy.getBoundingClientRect().top)),
      );

    await dialog.getByRole("radio", { name: "Headers" }).click();
    // Three new frames and the one they come from, all starting where it was.
    await expect(copies).toHaveCount(4);
    for (const top of await tops()) {
      expect(Math.abs(top - (original?.y ?? 0))).toBeLessThan(15);
    }
    // They part: some go up, some go down.
    await advanceAnimations(page, 210);
    expect(Math.max(...(await tops())) - Math.min(...(await tops()))).toBeGreaterThan(
      100,
    );
    await finishAnimations(page);
    await expect(copies).toHaveCount(0);
    await expect(demoArea(page).locator("[data-shell]")).toHaveCount(3);
    await expect(shell(page)).toBeVisible();

    // Back again, three close up into one.
    await dialog.getByRole("radio", { name: "Layers" }).click();
    await expect(copies).toHaveCount(4);
    await finishAnimations(page);
    await expect(copies).toHaveCount(0);
    await expect(demoArea(page).locator("[data-shell]")).toHaveCount(1);

    // The keyboard changes it at once.
    await dialog.getByRole("radio", { name: "Headers" }).press("ArrowLeft");
    await expect(demoArea(page).locator("[data-shell]")).toHaveCount(1);
    await expect(page.locator("[data-morph-layer]")).toHaveCount(0);
  });

  test("a swapped variant does not replay the component's entrance", async ({ page }) => {
    await gotoPage(page, "/", { waitUntil: "domcontentloaded" });
    const dialog = await openPreview(page, "stat-grid");
    await page.waitForTimeout(700);
    // The faintest of the cards Motion would otherwise fade in.
    const faintest = () =>
      demoArea(page).evaluate((stage) =>
        Math.min(
          ...[...stage.querySelectorAll("[data-shell] .text-start")].map((card) =>
            Number(getComputedStyle(card).opacity),
          ),
        ),
      );

    await pauseAnimations(page);

    await dialog.getByRole("radio", { name: "Sparklines" }).click();
    expect(await faintest()).toBe(1);
    // Reset still replays it.
    await dialog.getByRole("button", { name: "Reset" }).click();
    await expect.poll(faintest).toBeLessThan(1);
  });

  test("closing brings theme, variant and width back on the way out", async ({
    page,
  }) => {
    const watch = watchBrowser(page);
    await gotoPage(page, "/", { waitUntil: "domcontentloaded" });
    const dialog = await openPreview(page, "surface");
    await page.waitForTimeout(700);
    await dialog.getByRole("button", { name: "Toggle preview theme" }).click();
    await dialog.getByRole("radio", { name: "Headers" }).click();
    await dialog.getByRole("radio", { name: "Phone" }).click();
    await expect(page.locator("[data-morph-layer]")).toHaveCount(0);
    const panel = page.locator('[role="dialog"] > div').first();
    const ink = () =>
      panel.evaluate((el) => getComputedStyle(el).getPropertyValue("--foreground"));
    const light = await ink();
    await pauseAnimations(page);

    await dialog.getByRole("button", { name: "Close preview" }).click();
    await advanceAnimations(page, 240);
    // Part way: the colour is between the two themes, and the demo is still live.
    expect(await ink()).not.toBe(light);
    expect(await ink()).not.toBe(
      await page.evaluate(() =>
        getComputedStyle(document.documentElement).getPropertyValue("--foreground"),
      ),
    );
    await expect(demoArea(page).locator("[data-shell]")).toHaveCount(1);
    await finishAnimations(page);
    await expect(page.getByRole("dialog")).toHaveCount(0);
    expectCleanBrowser(watch);
  });

  test("the preview counts frames per second", async ({ page }) => {
    await gotoPage(page, "/", { waitUntil: "domcontentloaded" });
    await openPreview(page, "surface");
    await expect(page.getByTestId("fps")).toHaveText(/^\d+ fps$/);
  });
});

test("links in a demo stay in the preview", async ({ page, context }) => {
  const watch = watchBrowser(page);
  await gotoPage(page, "/", { waitUntil: "domcontentloaded" });
  // A breadcrumb has no Shell, so this does not go through openPreview.
  await page.locator('#content ul.grid > li > a[href="/components/breadcrumb"]').click();
  await expect(demoArea(page).getByRole("link").first()).toBeVisible();
  const url = page.url();
  await demoArea(page).getByRole("link").first().click();
  await demoArea(page).getByRole("link").first().press("Enter");
  await page.waitForTimeout(500);
  expect(page.url()).toBe(url);
  await expect(page.getByRole("dialog").first()).toBeVisible();

  await gotoPage(page, "/components/link", { waitUntil: "domcontentloaded" });
  await expect(page.getByTestId("fps")).toHaveText(/^\d+ fps$/);
  const here = page.url();
  // A same-tab page, an external new tab and a hash.
  for (const selector of ['a[href^="/"]', 'a[target="_blank"]', 'a[href^="#"]']) {
    const link = demoArea(page).locator(selector).first();
    if ((await link.count()) > 0) {
      await link.click();
    }
  }
  await page.waitForTimeout(500);
  expect(page.url()).toBe(here);
  expect(context.pages()).toHaveLength(1);

  await gotoPage(page, "/components/table-of-contents", {
    waitUntil: "domcontentloaded",
  });
  await expect(page.getByTestId("fps")).toHaveText(/^\d+ fps$/);
  const toc = demoArea(page).getByRole("link").last();
  await toc.scrollIntoViewIfNeeded();
  const scrolled = await page.evaluate(() => window.scrollY);
  const box = demoArea(page).locator('[data-slot="scroll-area-viewport"]');
  await toc.click();
  await expect.poll(() => box.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
  expect(await page.evaluate(() => window.scrollY)).toBe(scrolled);
  expect(new URL(page.url()).hash).toBe("");
  expectCleanBrowser(watch);
});

test("the language switch translates the demo and turns it right to left", async ({
  page,
}) => {
  const watch = watchBrowser(page);
  await gotoPage(page, "/components/stat-grid", { waitUntil: "domcontentloaded" });
  await expect(page.getByTestId("fps")).toHaveText(/^\d+ fps$/);
  const radio = page.getByRole("radio", { name: "العربية" });
  await radio.click();
  await expect(demoArea(page)).toHaveAttribute("dir", "rtl");
  await expect(demoArea(page).getByText("أكتوبر في لمحة")).toBeVisible();
  await page.getByRole("radio", { name: "English" }).click();
  await expect(demoArea(page).getByText("October at a glance")).toBeVisible();
  expectCleanBrowser(watch);
});
