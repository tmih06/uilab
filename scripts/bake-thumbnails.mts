/**
 * Records each card walkthrough as DOM mutations in the production build and
 * stores the result as a compact rrweb event stream. Cards replay those DOM
 * events instead of running component code or decoding low-frame-rate video.
 */
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { createReadStream, existsSync, statSync } from "node:fs";
import { mkdir, mkdtemp, readFile, readdir, rm, stat, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import os from "node:os";
import path from "node:path";
import { brotliCompressSync, constants as zlibConstants } from "node:zlib";
import type { Browser } from "@playwright/test";
import type { eventWithTime } from "rrweb";
import { catalog } from "../src/lib/catalog.ts";

const dist = path.resolve("dist");
const thumbnails = path.join(dist, "thumbnails");
const viewport = { width: 640, height: 400 };
const maxRecordingMs = Number(process.env.BAKE_MAX_MS ?? 4000);

// Workers Builds caches Bun's global cache between builds. Keep the large
// browser there too so only a cache-missing first build downloads it.
const workersCache =
  process.env.WORKERS_CI === "1"
    ? path.join(os.homedir(), ".bun", "install", "cache")
    : undefined;
if (workersCache && !process.env.PLAYWRIGHT_BROWSERS_PATH) {
  process.env.PLAYWRIGHT_BROWSERS_PATH = path.join(workersCache, "ms-playwright");
}

const mime = new Map([
  [".html", "text/html; charset=utf-8"],
  [".js", "text/javascript; charset=utf-8"],
  [".css", "text/css; charset=utf-8"],
  [".json", "application/json; charset=utf-8"],
  [".svg", "image/svg+xml"],
  [".png", "image/png"],
  [".jpg", "image/jpeg"],
  [".webp", "image/webp"],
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

function textHash(text: string) {
  return createHash("sha256").update(text).digest("hex").slice(0, 12);
}

const repoRoot = path.resolve(".");
const playbackCache = path.join(
  workersCache ?? path.join(os.homedir(), ".cache"),
  "uilab-playbacks-v1",
);
const fileContents = new Map<string, Promise<Buffer>>();

function readRepoFile(file: string) {
  let contents = fileContents.get(file);
  if (!contents) {
    contents = readFile(file);
    fileContents.set(file, contents);
  }
  return contents;
}

const directoryFiles = new Map<string, Promise<Array<string>>>();

function filesRecursively(directory: string): Promise<Array<string>> {
  let files = directoryFiles.get(directory);
  if (!files) {
    files = listFilesRecursively(directory);
    directoryFiles.set(directory, files);
  }
  return files;
}

async function listFilesRecursively(directory: string): Promise<Array<string>> {
  const files: Array<string> = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await filesRecursively(file)));
    } else if (entry.isFile()) {
      files.push(file);
    }
  }
  return files;
}

const existingFiles = new Map<string, Promise<string | undefined>>();

function existingFile(candidate: string) {
  let file = existingFiles.get(candidate);
  if (!file) {
    file = findExistingFile(candidate);
    existingFiles.set(candidate, file);
  }
  return file;
}

async function findExistingFile(candidate: string) {
  const candidates = path.extname(candidate)
    ? [candidate]
    : [
        candidate,
        `${candidate}.tsx`,
        `${candidate}.ts`,
        `${candidate}.jsx`,
        `${candidate}.js`,
        `${candidate}.json`,
        `${candidate}.css`,
        path.join(candidate, "index.tsx"),
        path.join(candidate, "index.ts"),
      ];
  for (const file of candidates) {
    try {
      if ((await stat(file)).isFile()) {
        return file;
      }
    } catch {
      // Try the next resolution candidate.
    }
  }
  return undefined;
}

const resolvedImports = new Map<string, Promise<string | undefined>>();

function resolveImport(specifier: string, fromFile: string) {
  const key = `${fromFile}\0${specifier}`;
  let resolved = resolvedImports.get(key);
  if (!resolved) {
    resolved = findResolvedImport(specifier, fromFile);
    resolvedImports.set(key, resolved);
  }
  return resolved;
}

async function findResolvedImport(specifier: string, fromFile: string) {
  let candidate: string | undefined;
  if (specifier.startsWith(".")) {
    candidate = path.resolve(path.dirname(fromFile), specifier);
  } else if (specifier.startsWith("@registry/")) {
    candidate = path.resolve("registry", specifier.slice("@registry/".length));
  } else if (specifier.startsWith("@/")) {
    candidate = path.resolve("src", specifier.slice(2));
  }
  if (!candidate) {
    return undefined;
  }
  const file = await existingFile(candidate);
  return file?.startsWith(repoRoot) ? file : undefined;
}

const importPattern =
  /(?:import|export)\s+(?:[^;"']+?\s+from\s+)?["']([^"']+)["']|import\s*\(\s*["']([^"']+)["']\s*\)/g;
const parsedSource = /\.(?:tsx?|jsx?|mts|cts)$/;
const parsedImports = new Map<string, Promise<Array<string>>>();

function importsInFile(file: string) {
  let imports = parsedImports.get(file);
  if (!imports) {
    imports = readRepoFile(file).then((contents) => {
      const specifiers: Array<string> = [];
      for (const match of contents.toString("utf8").matchAll(importPattern)) {
        const specifier = match[1] ?? match[2];
        if (specifier) {
          specifiers.push(specifier);
        }
      }
      return specifiers;
    });
    parsedImports.set(file, imports);
  }
  return imports;
}

const localeFiles = filesRecursively(path.resolve("src/lib/locales"));

async function dependencyFilesFor(slug: string) {
  const fixedFiles = [
    "index.html",
    "package.json",
    "bun.lock",
    "vite.config.ts",
    "scripts/bake-thumbnails.mts",
    "src/app.tsx",
    "src/entry-client.tsx",
    "src/globals.css",
    "src/pages/home.tsx",
    "src/routes.tsx",
    "src/components/docs/demo.tsx",
    "src/components/docs/preview-demo.tsx",
    "src/components/docs/use-walkthrough.ts",
    "src/components/site/component-browser.tsx",
    "src/components/site/component-card.tsx",
    "src/components/site/component-thumbnail.tsx",
    "src/components/site/thumbnail-fit.ts",
    "src/components/site/thumbnail-snapshot.ts",
    "src/lib/walkthrough/player.ts",
    "src/lib/walkthrough/scripts.ts",
  ].map((file) => path.resolve(file));
  const queue = [
    ...(await filesRecursively(path.resolve("registry", slug))),
    ...(await localeFiles),
    ...fixedFiles,
  ];
  const seen = new Set<string>();
  for (let index = 0; index < queue.length; index += 1) {
    const file = path.resolve(queue[index]);
    if (seen.has(file) || !file.startsWith(repoRoot)) {
      continue;
    }
    seen.add(file);
    if (!parsedSource.test(file)) {
      continue;
    }
    for (const specifier of await importsInFile(file)) {
      const resolved = await resolveImport(specifier, file);
      if (resolved && !seen.has(resolved)) {
        queue.push(resolved);
      }
    }
  }
  return [...seen].sort();
}

const fileDigests = new Map<string, Promise<string>>();

function fileDigest(file: string) {
  let digest = fileDigests.get(file);
  if (!digest) {
    digest = readRepoFile(file).then((contents) =>
      createHash("sha256").update(contents).digest("hex"),
    );
    fileDigests.set(file, digest);
  }
  return digest;
}

async function playbackInputHash(slug: string) {
  const hash = createHash("sha256");
  hash.update(`uilab-playback-v1:${maxRecordingMs}\n`);
  for (const file of await dependencyFilesFor(slug)) {
    hash.update(path.relative(repoRoot, file));
    hash.update("\0");
    hash.update(await fileDigest(file));
    hash.update("\0");
  }
  return hash.digest("hex").slice(0, 20);
}

type PlaybackFit = { scale: number; cx: number; cy: number };
type PlaybackMeta = PlaybackFit & {
  compressedBytes: number;
  count: number;
  duration: number;
};

function isPlaybackMeta(value: unknown): value is PlaybackMeta {
  return (
    typeof value === "object" &&
    value !== null &&
    "scale" in value &&
    typeof value.scale === "number" &&
    positiveNumber(value.scale) !== undefined &&
    "cx" in value &&
    typeof value.cx === "number" &&
    Number.isFinite(value.cx) &&
    "cy" in value &&
    typeof value.cy === "number" &&
    Number.isFinite(value.cy) &&
    "compressedBytes" in value &&
    typeof value.compressedBytes === "number" &&
    "count" in value &&
    typeof value.count === "number" &&
    positiveNumber(value.count) !== undefined &&
    "duration" in value &&
    typeof value.duration === "number"
  );
}

async function writePlaybackOutput(slug: string, json: string) {
  const name = `${slug}.${textHash(json)}.events.json`;
  await writeFile(path.join(thumbnails, name), json);
  return `/thumbnails/${name}`;
}

function playbackResult(slug: string, events: string, json: string, meta: PlaybackMeta) {
  return {
    slug,
    events,
    fit: { scale: meta.scale, cx: meta.cx, cy: meta.cy },
    bytes: Buffer.byteLength(json),
    compressedBytes: meta.compressedBytes,
    duration: meta.duration,
    count: meta.count,
  };
}

async function readCachedPlayback(key: string) {
  try {
    const prefix = path.join(playbackCache, key);
    const [json, metaText] = await Promise.all([
      readFile(`${prefix}.events.json`, "utf8"),
      readFile(`${prefix}.meta.json`, "utf8"),
    ]);
    const value: unknown = JSON.parse(metaText);
    if (
      !isPlaybackMeta(value) ||
      !json.includes("/__uilab-playback.css") ||
      !json.includes('"type":2')
    ) {
      return undefined;
    }
    return { json, meta: value };
  } catch {
    return undefined;
  }
}

// Set PLAYWRIGHT_BROWSERS_PATH before this import: Playwright reads it while loading.
const { chromium } = await import("@playwright/test");

function aptResult(command: string, args: Array<string>, cwd: string) {
  const result = spawnSync(command, args, { cwd, encoding: "utf8" });
  if (result.error || result.status !== 0) {
    throw new Error(result.stderr || result.stdout || `${command} failed`);
  }
}

/**
 * Downloads Chromium's few missing Ubuntu libraries without root and extracts
 * them into the Workers build cache. Subsequent builds reuse both the extracted
 * libraries and the browser itself.
 */
async function installBrowserLibraries() {
  const root = workersCache ?? path.join(os.homedir(), ".cache");
  const prefix = path.join(root, "uilab-chromium-deps-v1");
  const complete = path.join(prefix, ".complete");
  const libraryPath = [
    path.join(prefix, "usr", "lib", "x86_64-linux-gnu"),
    path.join(prefix, "lib", "x86_64-linux-gnu"),
  ].join(":");
  const env = {
    ...process.env,
    LD_LIBRARY_PATH: process.env.LD_LIBRARY_PATH
      ? `${libraryPath}:${process.env.LD_LIBRARY_PATH}`
      : libraryPath,
  };
  if (existsSync(complete)) {
    return env;
  }

  const scratch = await mkdtemp(path.join(os.tmpdir(), "uilab-browser-deps-"));
  try {
    const lists = path.join(scratch, "lists");
    const cache = path.join(scratch, "cache");
    const debs = path.join(scratch, "debs");
    await mkdir(path.join(lists, "partial"), { recursive: true });
    await mkdir(path.join(cache, "archives", "partial"), { recursive: true });
    await mkdir(debs, { recursive: true });
    const aptConfig = ["-o", `Dir::State::Lists=${lists}`, "-o", `Dir::Cache=${cache}`];
    aptResult("apt-get", [...aptConfig, "update", "-qq"], scratch);

    const packages = [
      ["libgbm1"],
      ["libxcomposite1"],
      ["libxdamage1"],
      ["libxfixes3"],
      ["libxrandr2"],
      ["libasound2t64", "libasound2"],
      ["libatk1.0-0t64", "libatk1.0-0"],
      ["libatk-bridge2.0-0t64", "libatk-bridge2.0-0"],
      ["libatspi2.0-0t64", "libatspi2.0-0"],
      ["libxkbcommon0"],
      ["libxi6"],
    ];
    console.log("downloading Chromium system libraries for thumbnail baking");
    for (const candidates of packages) {
      let installed = false;
      let lastError: unknown;
      for (const name of candidates) {
        try {
          aptResult("apt-get", [...aptConfig, "download", name], debs);
          installed = true;
          break;
        } catch (error) {
          lastError = error;
        }
      }
      if (!installed) {
        throw new Error(`failed to download ${candidates[0]}`, { cause: lastError });
      }
    }

    await rm(prefix, { recursive: true, force: true });
    await mkdir(prefix, { recursive: true });
    for (const file of await readdir(debs)) {
      if (file.endsWith(".deb")) {
        aptResult("dpkg-deb", ["-x", path.join(debs, file), prefix], scratch);
      }
    }
    await writeFile(complete, "ok\n");
    return env;
  } finally {
    await rm(scratch, { recursive: true, force: true });
  }
}

const executableMissing = (error: unknown) =>
  error instanceof Error && error.message.includes("Executable doesn't exist");
const librariesMissing = (error: unknown) =>
  error instanceof Error &&
  (error.message.includes("error while loading shared libraries") ||
    error.message.includes("Failed to launch"));

async function launchChromium() {
  try {
    return await chromium.launch({ headless: true });
  } catch (error) {
    if (!executableMissing(error)) {
      if (!librariesMissing(error)) {
        throw error;
      }
    } else {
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
    }
  }

  try {
    return await chromium.launch({ headless: true });
  } catch (error) {
    if (!librariesMissing(error)) {
      throw error;
    }
  }

  const env = await installBrowserLibraries();
  try {
    return await chromium.launch({ headless: true, env });
  } catch (error) {
    throw new Error("failed to launch Chromium for thumbnail baking", {
      cause: error,
    });
  }
}

function positiveNumber(value: unknown) {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : undefined;
}

function normalizeEvents(events: Array<eventWithTime>) {
  if (!events.some((event) => (event.type as number) === 2)) {
    throw new Error("recording has no full DOM snapshot");
  }
  for (const event of events) {
    if ((event.type as number) !== 3) {
      continue;
    }
    const data: unknown = event.data;
    if (typeof data !== "object" || data === null) {
      continue;
    }
    const source = "source" in data ? data.source : undefined;
    const attributes = "attributes" in data ? data.attributes : undefined;
    if (source === 0 && attributes !== undefined && !Array.isArray(attributes)) {
      throw new Error("recording has malformed DOM attribute mutations");
    }
  }
  const first = events[0]?.timestamp ?? 0;
  for (const event of events) {
    event.timestamp = Math.max(0, Math.round(event.timestamp - first));
    delete event.delay;
  }
  return events;
}

const highPrecisionDecimal = /-?\d*\.\d{3,}/g;

function roundHighPrecisionDecimals(value: string) {
  return value.replaceAll(highPrecisionDecimal, (match) =>
    Number.parseFloat(match)
      .toFixed(2)
      .replace(/(\.\d*?)0+$/, "$1")
      .replace(/\.$/, ""),
  );
}

type SerializableValue =
  | string
  | number
  | boolean
  | null
  | undefined
  | Array<SerializableValue>
  | { [key: string]: SerializableValue };

function roundDeep(value: unknown): SerializableValue {
  if (typeof value === "string") {
    return roundHighPrecisionDecimals(value);
  }
  if (
    typeof value === "number" ||
    typeof value === "boolean" ||
    value === null ||
    value === undefined
  ) {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map(roundDeep);
  }
  if (typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, nested]) => [key, roundDeep(nested)]),
    );
  }
  return undefined;
}

/** Geometry does not need thousandths of a pixel in a card-sized playback. */
function compactAttributes(_key: string, value: unknown) {
  return roundDeep(value);
}

async function bakeOne({
  browser,
  origin,
  slug,
  recorderSource,
  inputKey,
}: {
  browser: Browser;
  origin: string;
  slug: string;
  recorderSource: string;
  inputKey: string;
}) {
  const context = await browser.newContext({
    viewport,
    colorScheme: "dark",
    reducedMotion: "no-preference",
  });
  try {
    await context.addInitScript({
      content: `${recorderSource}\nwindow.__uilabEvents=[];window.__uilabStartRecording=()=>{window.__uilabEvents=[];window.__uilabStopRecording=rrweb.record({emit:(event)=>window.__uilabEvents.push(event),inlineStylesheet:false,collectFonts:false,recordCanvas:true,slimDOMOptions:'all',sampling:{mousemove:false,mouseInteraction:true,scroll:50,input:'all',canvas:30}});return window.__uilabEvents.length};`,
    });
    await context.addInitScript(() => {
      try {
        localStorage.setItem("theme", "dark");
      } catch {
        // Storage can be unavailable in unusual embedding contexts.
      }
    });

    const page = await context.newPage();
    await page.goto(`${origin}/?bake=${encodeURIComponent(slug)}`, { waitUntil: "load" });
    await page.waitForSelector("[data-uilab-bake-ready]", { timeout: 15_000 });
    await page.evaluate(async () => {
      await document.fonts.ready;
    });
    await page.waitForFunction(() => {
      const stage = document.querySelector<HTMLElement>(
        "[data-bake-stage] [data-entrance] > div",
      );
      return !!stage && Number(stage.dataset.scale) > 0;
    });
    const fit = await page.evaluate(() => {
      const stage = document.querySelector<HTMLElement>(
        "[data-bake-stage] [data-entrance] > div",
      );
      return {
        scale: Number(stage?.dataset.scale),
        cx: Number(stage?.dataset.cx),
        cy: Number(stage?.dataset.cy),
      };
    });
    if (
      !positiveNumber(fit.scale) ||
      !Number.isFinite(fit.cx) ||
      !Number.isFinite(fit.cy)
    ) {
      throw new Error(`thumbnail stage was not measured: ${JSON.stringify(fit)}`);
    }

    // Let the walkthrough remount its autoplaying demo before the full snapshot.
    // Otherwise every stream begins by serializing a duplicate copy of that demo.
    // Scripted input still has not started: the player first waits for the demo.
    await page.evaluate(() => {
      window.dispatchEvent(new Event("uilab-bake-play"));
    });
    await page.waitForSelector("[data-walkthrough-playing]", { timeout: 12_000 });
    await page.waitForTimeout(120);
    const endsAt = Date.now() + maxRecordingMs;
    await page.evaluate(() => {
      type BakeWindow = Window & {
        __uilabStartRecording?: () => number;
      };
      (window as BakeWindow).__uilabStartRecording?.();
    });
    await page
      .waitForSelector("[data-walkthrough-playing]", {
        state: "detached",
        timeout: Math.max(1, endsAt - Date.now()),
      })
      .catch(() => undefined);
    // Let the last scripted mutation land before cutting the loop.
    await page.waitForTimeout(80);

    const events = await page.evaluate(() => {
      type BakeWindow = Window & {
        __uilabEvents?: Array<eventWithTime>;
        __uilabStopRecording?: () => void;
      };
      const bake = window as BakeWindow;
      bake.__uilabStopRecording?.();
      return bake.__uilabEvents ?? [];
    });
    if (events.length < 2) {
      throw new Error(`recorded only ${events.length} events`);
    }

    let json = JSON.stringify(normalizeEvents(events), (key, value: unknown) =>
      key === "attributes" ? compactAttributes(key, value) : value,
    );
    json = json.replaceAll(origin, "");
    if (json.includes("http://127.0.0.1")) {
      throw new Error("recording still contains a bake-server URL");
    }
    const stylesheet = /\/assets\/[^"\\]+?\.css/.exec(json)?.[0];
    if (!stylesheet) {
      throw new Error("recording does not reference the production stylesheet");
    }
    // The hashed asset name changes with unrelated site work. The player substitutes
    // the current stylesheet URL, which also makes unchanged recordings reusable.
    json = json.replaceAll(stylesheet, "/__uilab-playback.css");

    const compressedBytes = brotliCompressSync(json, {
      params: { [zlibConstants.BROTLI_PARAM_QUALITY]: 4 },
    }).length;
    const meta: PlaybackMeta = {
      scale: fit.scale,
      cx: fit.cx,
      cy: fit.cy,
      compressedBytes,
      duration: events.at(-1)?.timestamp ?? 0,
      count: events.length,
    };
    const output = await writePlaybackOutput(slug, json);
    await mkdir(playbackCache, { recursive: true });
    const cachePrefix = path.join(playbackCache, inputKey);
    await Promise.all([
      writeFile(`${cachePrefix}.events.json`, json),
      writeFile(`${cachePrefix}.meta.json`, JSON.stringify(meta)),
    ]);
    return playbackResult(slug, output, json, meta);
  } finally {
    await context.close().catch(() => undefined);
  }
}

const selectedSlugs = process.env.BAKE_SLUGS?.split(",")
  .map((slug) => slug.trim())
  .filter(Boolean);
const entries = catalog.filter(
  (entry) => !selectedSlugs || selectedSlugs.includes(entry.slug),
);
if (entries.length === 0) {
  throw new Error("no catalog entries selected for baking");
}

await mkdir(thumbnails, { recursive: true });
if (!selectedSlugs) {
  for (const file of await readdir(thumbnails)) {
    if (/(?:\.mp4|\.webp|\.events\.json)$/.test(file)) {
      await rm(path.join(thumbnails, file), { force: true });
    }
  }
}

const inputKeys = new Map<string, string>();
const results: Array<Awaited<ReturnType<typeof bakeOne>>> = [];
const misses: typeof entries = [];
await Promise.all(
  entries.map(async (entry) => {
    const key = await playbackInputHash(entry.slug);
    inputKeys.set(entry.slug, key);
    const cached =
      process.env.BAKE_REFRESH === "1" ? undefined : await readCachedPlayback(key);
    if (!cached) {
      misses.push(entry);
      return;
    }
    const output = await writePlaybackOutput(entry.slug, cached.json);
    results.push(playbackResult(entry.slug, output, cached.json, cached.meta));
  }),
);
if (results.length > 0) {
  console.log(`reused ${results.length}/${entries.length} cached card playbacks`);
}

const validCacheFiles = new Set(
  [...inputKeys.values()].flatMap((key) => [`${key}.events.json`, `${key}.meta.json`]),
);

if (misses.length > 0) {
  const browser = await launchChromium();
  const { server, origin } = await serveDist();
  const recorderSource = await readFile(
    path.resolve("node_modules/rrweb/umd/rrweb.min.js"),
    "utf8",
  );
  let done = 0;

  try {
    await mapLimit(misses, Number(process.env.BAKE_CONCURRENCY ?? 28), async (entry) => {
      const inputKey = inputKeys.get(entry.slug);
      if (!inputKey) {
        throw new Error(`missing playback input key for ${entry.slug}`);
      }
      try {
        results.push(
          await bakeOne({ browser, origin, slug: entry.slug, recorderSource, inputKey }),
        );
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        throw new Error(`failed to bake ${entry.slug}: ${message}`, { cause: error });
      }
      done += 1;
      if (done % 15 === 0 || done === misses.length) {
        console.log(`baked ${done}/${misses.length} card playbacks`);
      }
    });
  } finally {
    await browser.close().catch(() => undefined);
    await new Promise<void>((resolve) => {
      server.close(() => resolve());
    });
  }
}

if (!selectedSlugs && existsSync(playbackCache)) {
  for (const file of await readdir(playbackCache)) {
    if (!validCacheFiles.has(file)) {
      await rm(path.join(playbackCache, file), { force: true });
    }
  }
}

results.sort((a, b) => a.slug.localeCompare(b.slug));
const manifest: Record<
  string,
  { events: string; scale: number; cx: number; cy: number }
> = {};
for (const result of results) {
  manifest[result.slug] = { events: result.events, ...result.fit };
}

// The streams are content-addressed, so every prerendered page carries the tiny
// manifest. A direct landing on any route can then navigate to the cards without
// losing their immutable playback URLs.
const serialized = JSON.stringify(manifest).replaceAll("<", String.raw`\u003c`);
for (const file of await htmlFiles(dist)) {
  let html = await readFile(file, "utf8");
  if (!html.startsWith("<!doctype html")) {
    continue;
  }
  html = html.replaceAll(/<script>window\.__uilabThumbnails=[\s\S]*?<\/script>/g, "");
  html = html.replace(
    "</head>",
    `<script>window.__uilabThumbnails=${serialized};</script></head>`,
  );
  await writeFile(file, html);
}
await writeFile(path.join(thumbnails, "manifest.json"), `${serialized}\n`);

const bytes = results.reduce((total, result) => total + result.bytes, 0);
const compressed = results.reduce((total, result) => total + result.compressedBytes, 0);
const largest = results.reduce((max, result) => Math.max(max, result.bytes), 0);
console.log(
  `baked ${results.length} card playbacks: ${(bytes / 1024 / 1024).toFixed(2)} MB raw, ` +
    `about ${(compressed / 1024 / 1024).toFixed(2)} MB brotli, largest stream ${(largest / 1024).toFixed(0)} KB`,
);
