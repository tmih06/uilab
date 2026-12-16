/**
 * Records each card walkthrough in the production build and stores the result as
 * a small video plus poster in dist/thumbnails. Cards then only decode playback
 * assets instead of running every demo on the home page.
 */
import { spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { createReadStream, existsSync, statSync } from "node:fs";
import {
  copyFile,
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  rm,
  stat,
  writeFile,
} from "node:fs/promises";
import { createServer } from "node:http";
import os from "node:os";
import path from "node:path";
import { chromium } from "@playwright/test";
import type { Browser } from "@playwright/test";
import { catalog } from "../src/lib/catalog.ts";

let ffmpegBin = "ffmpeg";

const dist = path.resolve("dist");
const thumbnails = path.join(dist, "thumbnails");
const viewport = { width: 640, height: 400 };
const maxRecordingMs = Number(process.env.BAKE_MAX_MS ?? 4000);
const themes = ["dark", "light"] as const;
type Theme = (typeof themes)[number];

const mime = new Map([
  [".html", "text/html; charset=utf-8"],
  [".js", "text/javascript; charset=utf-8"],
  [".css", "text/css; charset=utf-8"],
  [".json", "application/json; charset=utf-8"],
  [".svg", "image/svg+xml"],
  [".png", "image/png"],
  [".jpg", "image/jpeg"],
  [".webp", "image/webp"],
  [".mp4", "video/mp4"],
  [".webm", "video/webm"],
  [".woff2", "font/woff2"],
]);

function staticFile(urlPath: string) {
  const clean = decodeURIComponent(urlPath).replace(/^\/+/, "");
  let file = path.resolve(dist, clean);
  if (!file.startsWith(dist)) {
    return undefined;
  }
  if (!existsSync(file) || statSync(file).isDirectory()) {
    if (path.extname(clean)) {
      return undefined;
    }
    file = path.join(dist, "index.html");
  }
  return existsSync(file) ? file : undefined;
}

async function serveDist() {
  const server = createServer((request, response) => {
    try {
      const url = new URL(request.url ?? "/", "http://local");
      const file = staticFile(url.pathname);
      if (!file) {
        response.writeHead(404).end("not found");
        return;
      }
      response.writeHead(200, {
        "content-type": mime.get(path.extname(file)) ?? "application/octet-stream",
        "cache-control": "no-store",
      });
      createReadStream(file).pipe(response);
    } catch {
      response.writeHead(500).end("server error");
    }
  });
  await new Promise<void>((resolve) => {
    server.listen(0, "127.0.0.1", () => resolve());
  });
  const address = server.address();
  if (!address || typeof address === "string") {
    throw new Error("thumbnail baking server did not get a TCP port");
  }
  return { server, origin: `http://127.0.0.1:${address.port}` };
}

async function mapLimit<T>(
  items: Array<T>,
  limit: number,
  worker: (item: T) => Promise<void>,
) {
  let index = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (index < items.length) {
        const item = items[index];
        index += 1;
        await worker(item);
      }
    }),
  );
}

function ffmpeg(args: Array<string>) {
  return new Promise<void>((resolve, reject) => {
    const child = spawn(ffmpegBin, args, { stdio: ["ignore", "ignore", "pipe"] });
    let stderr = "";
    child.stderr.on("data", (chunk: Buffer) => {
      stderr += chunk.toString();
    });
    child.once("error", reject);
    child.once("close", (code) => {
      if (code === 0) {
        resolve();
      } else {
        reject(new Error(`ffmpeg failed: ${stderr}`));
      }
    });
  });
}

async function htmlFiles(directory: string): Promise<Array<string>> {
  const files: Array<string> = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await htmlFiles(file)));
    } else if (entry.isFile() && entry.name.endsWith(".html")) {
      files.push(file);
    }
  }
  return files;
}

async function fileHash(file: string) {
  return createHash("sha256")
    .update(await readFile(file))
    .digest("hex")
    .slice(0, 12);
}

async function bakeOne({
  browser,
  origin,
  tempRoot,
  slug,
  theme,
}: {
  browser: Browser;
  origin: string;
  tempRoot: string;
  slug: string;
  theme: Theme;
}) {
  const rawDir = await mkdtemp(path.join(tempRoot, `${slug}-${theme}-`));
  const context = await browserContext(browser, rawDir, theme);
  let closed = false;
  try {
    const recordingStarted = Date.now();
    const page = await context.newPage();
    try {
      const cdp = await context.newCDPSession(page);
      const dark = theme === "dark";
      await cdp.send("Emulation.setDefaultBackgroundColorOverride", {
        color: dark ? { r: 25, g: 25, b: 25, a: 1 } : { r: 255, g: 255, b: 255, a: 1 },
      });
    } catch {
      // The background override only makes the recording's first frames seamless.
    }

    await page.goto(`${origin}/?bake=${encodeURIComponent(slug)}`, { waitUntil: "load" });
    await page.waitForSelector("[data-bake-stage] [data-entrance] > div", {
      timeout: 15_000,
    });
    // Recording starts with the page, necessarily before the bake harness has
    // hydrated. Wall time is the same clock the recorder uses, so discard the
    // harness startup instead of shipping a flash of the ordinary home page.
    const trimStart = Math.max(0, (Date.now() - recordingStarted - 100) / 1000);
    const recordingEndsAt = Date.now() + maxRecordingMs;
    await page.evaluate(async () => {
      await document.fonts.ready;
    });
    await page.waitForTimeout(60);
    const posterPng = path.join(rawDir, "poster.png");
    await page.screenshot({ path: posterPng, type: "png" });

    await page.waitForSelector("[data-walkthrough-playing]", { timeout: 12_000 });
    // Four seconds is enough to show the behavior while keeping the loop short
    // and the file small. Components whose scripts finish earlier end earlier.
    await page
      .waitForSelector("[data-walkthrough-playing]", {
        state: "detached",
        timeout: Math.max(1, recordingEndsAt - Date.now()),
      })
      .catch(() => undefined);
    await page.waitForTimeout(120);

    const video = page.video();
    if (!video) {
      throw new Error("Playwright did not create a video");
    }
    await context.close();
    closed = true;
    const rawVideo = await video.path();

    const mp4 = path.join(rawDir, "card.mp4");
    await ffmpeg([
      "-y",
      "-v",
      "error",
      "-i",
      rawVideo,
      "-ss",
      trimStart.toFixed(3),
      "-an",
      "-vf",
      "fps=20",
      "-c:v",
      "libx264",
      "-preset",
      "slow",
      "-crf",
      "32",
      "-pix_fmt",
      "yuv420p",
      "-movflags",
      "+faststart",
      mp4,
    ]);

    // Complex demos occasionally compress poorly; prefer a little sharpness loss
    // over one card costing many times the others on a slow connection.
    if ((await stat(mp4)).size > 300_000) {
      const smaller = path.join(rawDir, "card-smaller.mp4");
      await ffmpeg([
        "-y",
        "-v",
        "error",
        "-i",
        rawVideo,
        "-ss",
        trimStart.toFixed(3),
        "-an",
        "-vf",
        "fps=20",
        "-c:v",
        "libx264",
        "-preset",
        "slow",
        "-crf",
        "37",
        "-pix_fmt",
        "yuv420p",
        "-movflags",
        "+faststart",
        smaller,
      ]);
      if ((await stat(smaller)).size < (await stat(mp4)).size) {
        await copyFile(smaller, mp4);
      }
    }

    const poster = path.join(rawDir, "poster.webp");
    await ffmpeg([
      "-y",
      "-v",
      "error",
      "-i",
      posterPng,
      "-frames:v",
      "1",
      "-c:v",
      "libwebp",
      "-quality",
      "82",
      poster,
    ]);

    const videoName = `${slug}.${theme}.${await fileHash(mp4)}.mp4`;
    const posterName = `${slug}.${theme}.${await fileHash(poster)}.webp`;
    const mp4Out = path.join(thumbnails, videoName);
    const posterOut = path.join(thumbnails, posterName);
    await copyFile(mp4, mp4Out);
    await copyFile(poster, posterOut);
    return {
      slug,
      theme,
      video: `/thumbnails/${videoName}`,
      poster: `/thumbnails/${posterName}`,
      videoBytes: (await stat(mp4Out)).size,
      posterBytes: (await stat(posterOut)).size,
    };
  } finally {
    if (!closed) {
      await context.close().catch(() => undefined);
    }
  }
}

async function browserContext(browser: Browser, directory: string, theme: Theme) {
  const context = await browser.newContext({
    viewport,
    colorScheme: theme,
    reducedMotion: "no-preference",
    recordVideo: { dir: directory, size: viewport },
  });
  await context.addInitScript((value) => {
    try {
      localStorage.setItem("theme", value);
    } catch {
      // Storage can be unavailable in unusual embedding contexts.
    }
  }, theme);
  return context;
}

const selectedSlugs = process.env.BAKE_SLUGS?.split(",")
  .map((slug) => slug.trim())
  .filter(Boolean);
const selectedThemes = process.env.BAKE_THEMES?.split(",")
  .map((theme) => theme.trim())
  .filter(Boolean);
const bakeThemes = themes.filter(
  (theme) => !selectedThemes || selectedThemes.includes(theme),
);
const entries = catalog.filter(
  (entry) => !selectedSlugs || selectedSlugs.includes(entry.slug),
);
if (entries.length === 0) {
  throw new Error("no catalog entries selected for baking");
}

await mkdir(thumbnails, { recursive: true });
if (!selectedSlugs && !selectedThemes) {
  for (const file of await readdir(thumbnails)) {
    if (/\.(?:mp4|webp)$/.test(file)) {
      await rm(path.join(thumbnails, file), { force: true });
    }
  }
}

async function ensureFfmpeg() {
  const system = spawnSync("ffmpeg", ["-version"], { encoding: "utf8" });
  if (!system.error && system.status === 0) {
    return;
  }
  const { default: staticPath } = await import("ffmpeg-static");
  if (!staticPath) {
    throw new Error(
      "ffmpeg is required, and ffmpeg-static has no binary for this platform",
    );
  }
  if (!existsSync(staticPath)) {
    console.log("downloading the ffmpeg binary for thumbnail baking");
    const install = spawnSync(
      "node",
      [path.join(path.dirname(staticPath), "install.js")],
      {
        stdio: "inherit",
      },
    );
    if (install.error || install.status !== 0) {
      throw new Error("failed to download the ffmpeg binary");
    }
  }
  const bundled = spawnSync(staticPath, ["-version"], { encoding: "utf8" });
  if (bundled.error || bundled.status !== 0) {
    throw new Error("ffmpeg is required to bake thumbnails");
  }
  ffmpegBin = staticPath;
}

await ensureFfmpeg();

async function launchChromium() {
  try {
    return await chromium.launch({ headless: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (!message.includes("Executable doesn't exist")) {
      throw error;
    }
    console.log("installing Playwright Chromium for thumbnail baking");
    const install = spawnSync(
      "bunx",
      ["playwright", "install", "--only-shell", "chromium"],
      {
        stdio: "inherit",
      },
    );
    if (install.error || install.status !== 0) {
      throw new Error("failed to install Playwright Chromium", { cause: error });
    }
    return chromium.launch({ headless: true });
  }
}

const browser = await launchChromium();
const tempRoot = await mkdtemp(path.join(os.tmpdir(), "uilab-bake-"));
const { server, origin } = await serveDist();
const jobs = entries.flatMap((entry) =>
  bakeThemes.map((theme) => ({ slug: entry.slug, theme })),
);
const results: Array<Awaited<ReturnType<typeof bakeOne>>> = [];
let done = 0;

try {
  await mapLimit(jobs, Number(process.env.BAKE_CONCURRENCY ?? 12), async (job) => {
    try {
      results.push(await bakeOne({ browser, origin, tempRoot, ...job }));
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      throw new Error(`failed to bake ${job.slug}.${job.theme}: ${message}`, {
        cause: error,
      });
    }
    done += 1;
    if (done % 20 === 0 || done === jobs.length) {
      console.log(`baked ${done}/${jobs.length} card videos`);
    }
  });
} finally {
  await browser.close().catch(() => undefined);
  await new Promise<void>((resolve) => {
    server.close(() => resolve());
  });
  await rm(tempRoot, { recursive: true, force: true });
}

const manifest: Record<
  string,
  Partial<Record<Theme, { video: string; poster: string }>>
> = {};
for (const result of results) {
  manifest[result.slug] ??= {};
  manifest[result.slug][result.theme] = { video: result.video, poster: result.poster };
}

// The media is content-addressed, so every prerendered page carries the tiny
// manifest (about 5 KB compressed). A direct landing on any route can then
// navigate to the cards without losing their immutable media URLs. Rewriting
// the prerendered poster URLs also keeps hydration identical to the HTML.
const serialized = JSON.stringify(manifest).replaceAll("<", String.raw`\u003c`);
for (const file of await htmlFiles(dist)) {
  let html = await readFile(file, "utf8");
  if (!html.startsWith("<!doctype html")) {
    continue;
  }
  if (html.includes("/thumbnails/")) {
    for (const result of results) {
      html = html.replaceAll(
        `/thumbnails/${result.slug}.${result.theme}.webp`,
        result.poster,
      );
      html = html.replaceAll(
        `/thumbnails/${result.slug}.${result.theme}.mp4`,
        result.video,
      );
    }
  }
  html = html.replaceAll(/<script>window\.__uilabThumbnails=[\s\S]*?<\/script>/g, "");
  html = html.replace(
    "</head>",
    `<script>window.__uilabThumbnails=${serialized};</script></head>`,
  );
  await writeFile(file, html);
}
await writeFile(path.join(thumbnails, "manifest.json"), `${serialized}\n`);

const videoBytes = results.reduce((total, result) => total + result.videoBytes, 0);
const posterBytes = results.reduce((total, result) => total + result.posterBytes, 0);
const largest = results.reduce((max, result) => Math.max(max, result.videoBytes), 0);
console.log(
  `baked ${results.length} card videos: ${(videoBytes / 1024 / 1024).toFixed(2)} MB video, ` +
    `${(posterBytes / 1024 / 1024).toFixed(2)} MB posters, largest video ${(largest / 1024).toFixed(0)} KB`,
);
