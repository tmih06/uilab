#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const url = process.argv[2] ?? "http://127.0.0.1:5173/";
const pidfileIndex = process.argv.indexOf("--pidfile");
const pidfile = pidfileIndex === -1 ? undefined : process.argv[pidfileIndex + 1];

if (pidfile) {
  const expected = readFileSync(pidfile, "utf8").trim();
  const port = new URL(url).port || "80";
  const listening = execFileSync("lsof", ["-nP", `-iTCP:${port}`, "-sTCP:LISTEN", "-t"], {
    encoding: "utf8",
  })
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (!listening.includes(expected)) {
    throw new Error(
      `port ${port} is owned by pid ${listening.join(",") || "none"}, not ${expected} from ${pidfile}`,
    );
  }
}

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage();
try {
  const response = await page.goto(url, {
    waitUntil: "domcontentloaded",
    timeout: 15_000,
  });
  if (!response?.ok()) {
    throw new Error(`GET ${url} returned ${response?.status() ?? "no response"}`);
  }
  await page.locator('html[data-uilab-hydrated="true"]').waitFor({ timeout: 10_000 });
  await page.locator("#content").waitFor({ timeout: 10_000 });
  process.stdout.write(`ok: hydrated uilab at ${url}\n`);
} finally {
  await browser.close();
}
