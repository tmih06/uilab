#!/usr/bin/env node
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { chromium } from "@playwright/test";

function arg(name, fallback) {
  const index = process.argv.indexOf(`--${name}`);
  return index === -1 ? fallback : process.argv[index + 1];
}

const url = arg("url");
const out = arg("out", "test-results/verification");
const name = arg("name", "capture");
const selector = arg("selector");
const expectClean = process.argv.includes("--expect-clean");

if (!url) {
  process.stderr.write(
    "Usage: capture-page.mjs --url <url> [--out <dir>] [--name <name>] [--selector <css>] [--expect-clean]\n",
  );
  process.exit(2);
}

await mkdir(out, { recursive: true });

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
const messages = [];
page.on("console", (message) => {
  messages.push({ type: message.type(), text: message.text() });
});
page.on("pageerror", (error) => {
  messages.push({ type: "pageerror", text: error.message });
});

await page.goto(url, { waitUntil: "domcontentloaded", timeout: 30_000 });
await page.locator('html[data-uilab-hydrated="true"]').waitFor({ timeout: 15_000 });
await page.waitForTimeout(750);

const target = path.join(out, `${name}.png`);
if (selector) {
  await page.locator(selector).first().screenshot({ path: target });
} else {
  await page.screenshot({ path: target, fullPage: false });
}

const logTarget = path.join(out, `${name}.console.json`);
await writeFile(logTarget, `${JSON.stringify(messages, null, 2)}\n`);
await browser.close();

const errors = messages.filter(
  (message) => message.type === "error" || message.type === "pageerror",
);
process.stdout.write(`screenshot: ${target}\n`);
process.stdout.write(`console: ${logTarget}\n`);
process.stdout.write(`browser errors: ${errors.length}\n`);
if (expectClean && errors.length > 0) {
  process.exit(1);
}
