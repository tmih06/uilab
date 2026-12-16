/**
 * Bakes each card walkthrough at build time into crisp WebP posters and
 * hardware-decoded MP4/WebM videos (for both dark and light themes).
 *
 * Cards on the home page render a single <img> poster and decode <video> on
 * the GPU completely off the main thread — zero iframes, zero rrweb, and zero
 * raw component HTML in the catalog grid.
 */
import { spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { createReadStream, existsSync, statSync } from "node:fs";
import { mkdir, mkdtemp, readFile, readdir, rm, stat, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import os from "node:os";
import path from "node:path";
import type { Browser } from "@playwright/test";
import packageJson from "../package.json" with { type: "json" };
import { catalog } from "../src/lib/catalog.ts";
import { walkthroughs } from "../src/lib/walkthrough/scripts.ts";

const dist = path.resolve("dist");
const thumbnails = path.join(dist, "thumbnails");
const viewport = { width: 640, height: 400 };
const maxRecordingMs = Number(process.env.BAKE_MAX_MS ?? 4000);
const outputFps = 30;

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

function bufferHash(data: Buffer) {
  return createHash("sha256").update(data).digest("hex").slice(0, 12);
}

const CACHE_VERSION = "uilab-video-v2";
const repoRoot = path.resolve(".");
const playbackCache = path.join(
  workersCache ?? path.join(os.homedir(), ".cache"),
  CACHE_VERSION,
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

// Shared files that directly affect the rendered ?bake=<slug> viewport.
// Hashed directly without crawling into site-wide barrels (demo.tsx, scripts.ts,
// routes.tsx, catalog.ts) so editing one component or site chrome never
// invalidates unrelated cached videos.
const sharedVisualFiles = [
  "src/globals.css",
  "src/components/docs/use-walkthrough.ts",
  "src/components/site/thumbnail-fit.ts",
  "src/lib/walkthrough/player.ts",
  "src/lib/locales/en.tsx",
  "src/lib/locales/messages.ts",
].map((file) => path.resolve(file));

// Only packages that can change how a component renders or animates.
const runtimePackageFingerprint = JSON.stringify({
  react: packageJson.dependencies.react,
  "react-dom": packageJson.dependencies["react-dom"],
  motion: packageJson.dependencies.motion,
  "@phosphor-icons/react": packageJson.dependencies["@phosphor-icons/react"],
  "@ui-sdk/core": packageJson.dependencies["@ui-sdk/core"],
  "@ui-sdk/react": packageJson.dependencies["@ui-sdk/react"],
  "@winkfold/avatars": packageJson.dependencies["@winkfold/avatars"],
  torph: packageJson.dependencies.torph,
  "@fontsource-variable/geist": packageJson.dependencies["@fontsource-variable/geist"],
  "@fontsource-variable/geist-mono":
    packageJson.dependencies["@fontsource-variable/geist-mono"],
  "@fontsource/orbitron": packageJson.dependencies["@fontsource/orbitron"],
  tailwindcss: packageJson.devDependencies.tailwindcss,
});

const ignoredComponentFile =
  /(?:^|\/)(?:docs\.ts|playground\.ts|[^/]+\.test\.[cm]?[jt]sx?)$/;
const scriptsFile = path.resolve("src/lib/walkthrough/scripts.ts");
const demoBarrelFile = path.resolve("src/components/docs/demo.tsx");

async function dependencyFilesFor(slug: string) {
  const ownFiles = (await filesRecursively(path.resolve("registry", slug))).filter(
    (file) => !ignoredComponentFile.test(file),
  );
  const queue = [...ownFiles];
  const seen = new Set<string>();
  for (let index = 0; index < queue.length; index += 1) {
    const file = path.resolve(queue[index]);
    if (
      seen.has(file) ||
      !file.startsWith(repoRoot) ||
      file === scriptsFile ||
      file === demoBarrelFile
    ) {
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
  for (const file of sharedVisualFiles) {
    if (existsSync(file)) {
      seen.add(file);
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

type VideoEncoder = {
  bin: string;
  ext: "mp4" | "webm";
  args: Array<string>;
};

function probeFfmpeg(bin: string): VideoEncoder | undefined {
  const result = spawnSync(bin, ["-hide_banner", "-encoders"], {
    encoding: "utf8",
  });
  if (result.error || result.status !== 0) {
    return undefined;
  }
  const output = `${result.stdout}\n${result.stderr}`;
  if (/\blibx264\b/.test(output)) {
    return {
      bin,
      ext: "mp4",
      args: [
        "-c:v",
        "libx264",
        "-pix_fmt",
        "yuv420p",
        "-profile:v",
        "main",
        "-level",
        "3.1",
        "-crf",
        "24",
        "-preset",
        "medium",
        "-movflags",
        "+faststart",
      ],
    };
  }
  if (/\blibvpx-vp9\b/.test(output)) {
    return {
      bin,
      ext: "webm",
      args: [
        "-c:v",
        "libvpx-vp9",
        "-pix_fmt",
        "yuv420p",
        "-crf",
        "32",
        "-b:v",
        "0",
        "-deadline",
        "good",
        "-cpu-used",
        "4",
        "-row-mt",
        "1",
      ],
    };
  }
  if (/\blibvpx\b/.test(output)) {
    return {
      bin,
      ext: "webm",
      args: ["-c:v", "libvpx", "-pix_fmt", "yuv420p", "-crf", "24", "-b:v", "800k"],
    };
  }
  return undefined;
}

async function findPlaywrightFfmpeg() {
  const roots = [
    process.env.PLAYWRIGHT_BROWSERS_PATH,
    path.join(os.homedir(), ".cache", "ms-playwright"),
    path.join(os.homedir(), "Library", "Caches", "ms-playwright"),
  ].filter((root): root is string => !!root && existsSync(root));
  for (const root of roots) {
    for (const entry of await readdir(root, { withFileTypes: true })) {
      if (!entry.isDirectory() || !entry.name.startsWith("ffmpeg-")) {
        continue;
      }
      const dir = path.join(root, entry.name);
      for (const candidate of await readdir(dir)) {
        if (/^ffmpeg(?:-|\.)?/.test(candidate)) {
          const full = path.join(dir, candidate);
          if (statSync(full).isFile()) {
            return full;
          }
        }
      }
    }
  }
  return undefined;
}

async function probeExistingEncoder(): Promise<VideoEncoder | undefined> {
  const system = probeFfmpeg("ffmpeg");
  if (system) {
    return system;
  }
  const pwFfmpeg = await findPlaywrightFfmpeg();
  return pwFfmpeg ? probeFfmpeg(pwFfmpeg) : undefined;
}

async function resolveVideoEncoder(): Promise<VideoEncoder> {
  const existing = await probeExistingEncoder();
  if (existing) {
    return existing;
  }
  console.log("installing Playwright ffmpeg for thumbnail video baking");
  const install = spawnSync("bunx", ["playwright", "install", "ffmpeg"], {
    stdio: "inherit",
  });
  if (install.error || install.status !== 0) {
    throw new Error("failed to install Playwright ffmpeg");
  }
  const installed = await probeExistingEncoder();
  if (installed) {
    return installed;
  }
  throw new Error("no usable ffmpeg encoder found (libx264, libvpx-vp9, or libvpx)");
}

function serializedWalkthrough(slug: string, defaultVariant: string) {
  const steps = walkthroughs[`${slug}:${defaultVariant}`] ?? walkthroughs[slug] ?? null;
  return JSON.stringify(steps, (_key, value: unknown) =>
    typeof value === "function" ? String(value) : value,
  );
}

async function playbackInputHash(
  slug: string,
  defaultVariant: string,
  ext: VideoEncoder["ext"],
) {
  const hash = createHash("sha256");
  hash.update(`${CACHE_VERSION}:${ext}:${maxRecordingMs}:${outputFps}\n`);
  hash.update(runtimePackageFingerprint);
  hash.update("\0");
  hash.update(serializedWalkthrough(slug, defaultVariant));
  hash.update("\0");
  for (const file of await dependencyFilesFor(slug)) {
    hash.update(path.relative(repoRoot, file));
    hash.update("\0");
    hash.update(await fileDigest(file));
    hash.update("\0");
  }
  return hash.digest("hex").slice(0, 20);
}

type ThemeName = "dark" | "light";
type ThemeMedia = { poster: string; video: string };
type PlaybackFit = { scale: number; cx: number; cy: number; w: number; h: number };
type PlaybackMeta = PlaybackFit & {
  ext: "mp4" | "webm";
  posterBytes: number;
  videoBytes: number;
};

function positiveNumber(value: unknown) {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : undefined;
}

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
    "w" in value &&
    typeof value.w === "number" &&
    positiveNumber(value.w) !== undefined &&
    "h" in value &&
    typeof value.h === "number" &&
    positiveNumber(value.h) !== undefined &&
    "ext" in value &&
    (value.ext === "mp4" || value.ext === "webm") &&
    "posterBytes" in value &&
    typeof value.posterBytes === "number" &&
    "videoBytes" in value &&
    typeof value.videoBytes === "number"
  );
}

async function writeMediaFile(slug: string, theme: ThemeName, ext: string, data: Buffer) {
  const name = `${slug}.${theme}.${bufferHash(data)}.${ext}`;
  await writeFile(path.join(thumbnails, name), data);
  return `/thumbnails/${name}`;
}

type ThemeBuffers = {
  poster: Buffer;
  video: Buffer;
};

type CachedEntry = {
  dark: ThemeBuffers;
  light: ThemeBuffers;
  meta: PlaybackMeta;
};

async function readCachedPlayback(
  key: string,
  ext: VideoEncoder["ext"],
): Promise<CachedEntry | undefined> {
  try {
    const prefix = path.join(playbackCache, key);
    const metaText = await readFile(`${prefix}.meta.json`, "utf8");
    const meta: unknown = JSON.parse(metaText);
    if (!isPlaybackMeta(meta) || meta.ext !== ext) {
      return undefined;
    }
    const [darkPoster, darkVideo, lightPoster, lightVideo] = await Promise.all([
      readFile(`${prefix}.dark.webp`),
      readFile(`${prefix}.dark.${ext}`),
      readFile(`${prefix}.light.webp`),
      readFile(`${prefix}.light.${ext}`),
    ]);
    if (
      darkPoster.length === 0 ||
      darkVideo.length === 0 ||
      lightPoster.length === 0 ||
      lightVideo.length === 0 ||
      darkPoster.length + lightPoster.length !== meta.posterBytes ||
      darkVideo.length + lightVideo.length !== meta.videoBytes
    ) {
      return undefined;
    }
    return {
      dark: { poster: darkPoster, video: darkVideo },
      light: { poster: lightPoster, video: lightVideo },
      meta,
    };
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

type CapturedFrame = {
  data: Buffer;
  atMs: number;
};

async function encodeFramesToVideo(
  firstFrame: Buffer,
  frames: Array<CapturedFrame>,
  encoder: VideoEncoder,
) {
  const scratch = await mkdtemp(path.join(os.tmpdir(), "uilab-video-"));
  try {
    // Resample the variable-rate screencast onto a constant outputFps grid:
    // each output frame shows the capture active at its timestamp. Gaps over
    // 1.5s are capped, matching the old per-frame duration clamp, so long
    // walkthrough waits do not bloat the loop.
    const samples: Array<{ data: Buffer; atSec: number }> = [
      { data: firstFrame, atSec: 0 },
    ];
    let totalSec = 1.5;
    if (frames.length > 0) {
      let atSec = Math.min(0.4, Math.max(1 / outputFps, frames[0].atMs / 1000));
      samples.push({ data: frames[0].data, atSec });
      for (let i = 1; i < frames.length; i += 1) {
        const gap = (frames[i].atMs - frames[i - 1].atMs) / 1000;
        atSec += Math.min(1.5, Math.max(1 / 60, gap));
        samples.push({ data: frames[i].data, atSec });
      }
      totalSec = atSec + 0.3;
    }
    const totalFrames = Math.max(1, Math.ceil(totalSec * outputFps));
    const output: Array<Buffer> = [];
    let sampleIndex = 0;
    for (let index = 0; index < totalFrames; index += 1) {
      const atSec = index / outputFps;
      while (
        sampleIndex + 1 < samples.length &&
        samples[sampleIndex + 1].atSec <= atSec
      ) {
        sampleIndex += 1;
      }
      output.push(samples[sampleIndex].data);
    }

    // Pipe MJPEG frames instead of the concat demuxer: Playwright's bundled
    // ffmpeg (the only encoder on CI) enables just the image2pipe demuxer,
    // the mjpeg decoder and the scale filter — no concat, no image2 sequence.
    const outputPath = path.join(scratch, `out.${encoder.ext}`);
    await new Promise<void>((resolve, reject) => {
      const child = spawn(
        encoder.bin,
        [
          "-y",
          "-hide_banner",
          "-loglevel",
          "error",
          "-f",
          "image2pipe",
          "-vcodec",
          "mjpeg",
          "-framerate",
          String(outputFps),
          "-i",
          "pipe:0",
          "-an",
          "-vf",
          "scale=trunc(iw/2)*2:trunc(ih/2)*2",
          ...encoder.args,
          outputPath,
        ],
        { stdio: ["pipe", "ignore", "pipe"] },
      );
      const stderr: Array<Buffer> = [];
      child.stderr.on("data", (chunk: Buffer) => stderr.push(chunk));
      child.once("error", reject);
      child.once("close", (code) => {
        if (code === 0) {
          resolve();
        } else {
          reject(
            new Error(
              Buffer.concat(stderr).toString("utf8") || "ffmpeg video encoding failed",
            ),
          );
        }
      });
      child.stdin.once("error", () => undefined);
      void (async () => {
        for (const frame of output) {
          if (child.stdin.destroyed || child.exitCode !== null) {
            return;
          }
          if (!child.stdin.write(frame)) {
            await new Promise<void>((done) => {
              child.stdin.once("drain", done);
            });
          }
        }
        child.stdin.end();
      })().catch(() => undefined);
    });
    return await readFile(outputPath);
  } finally {
    await rm(scratch, { recursive: true, force: true });
  }
}

async function recordTheme({
  browser,
  origin,
  slug,
  theme,
  encoder,
}: {
  browser: Browser;
  origin: string;
  slug: string;
  theme: ThemeName;
  encoder: VideoEncoder;
}): Promise<{ buffers: ThemeBuffers; fit: PlaybackFit }> {
  const context = await browser.newContext({
    viewport,
    colorScheme: theme,
    reducedMotion: "no-preference",
  });
  try {
    await context.addInitScript((mode: ThemeName) => {
      try {
        localStorage.setItem("theme", mode);
      } catch {
        // Storage can be unavailable in unusual embedding contexts.
      }
    }, theme);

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
      return (
        !!stage &&
        Number(stage.dataset.scale) > 0 &&
        Number(stage.dataset.w) > 0 &&
        Number(stage.dataset.h) > 0
      );
    });
    const fit = await page.evaluate(() => {
      const stage = document.querySelector<HTMLElement>(
        "[data-bake-stage] [data-entrance] > div",
      );
      return {
        scale: Number(stage?.dataset.scale),
        cx: Number(stage?.dataset.cx),
        cy: Number(stage?.dataset.cy),
        w: Number(stage?.dataset.w),
        h: Number(stage?.dataset.h),
      };
    });
    if (
      !positiveNumber(fit.scale) ||
      !Number.isFinite(fit.cx) ||
      !Number.isFinite(fit.cy) ||
      !positiveNumber(fit.w) ||
      !positiveNumber(fit.h)
    ) {
      throw new Error(`thumbnail stage was not measured: ${JSON.stringify(fit)}`);
    }

    // Wait one paint for the fitted still state, then capture the crisp WebP
    // poster via CDP and matching JPEG frame 0 before playback begins.
    await page.waitForTimeout(80);
    const cdp = await context.newCDPSession(page);
    const [posterShot, firstFrame] = await Promise.all([
      cdp.send("Page.captureScreenshot", { format: "webp", quality: 88 }),
      page.screenshot({ type: "jpeg", quality: 92 }),
    ]);
    const poster = Buffer.from(posterShot.data, "base64");

    const frames: Array<CapturedFrame> = [];
    let recording = false;
    let startedAt = 0;
    cdp.on("Page.screencastFrame", (event) => {
      void cdp
        .send("Page.screencastFrameAck", { sessionId: event.sessionId })
        .catch(() => undefined);
      if (!recording) {
        return;
      }
      const atMs = Math.max(0, performance.now() - startedAt);
      if (atMs <= maxRecordingMs + 250) {
        frames.push({ data: Buffer.from(event.data, "base64"), atMs });
      }
    });

    await cdp.send("Page.startScreencast", {
      format: "jpeg",
      quality: 92,
      maxWidth: viewport.width,
      maxHeight: viewport.height,
      everyNthFrame: 1,
    });

    startedAt = performance.now();
    recording = true;
    await page.evaluate(() => {
      window.dispatchEvent(new Event("uilab-bake-play"));
    });
    await page.waitForSelector("[data-walkthrough-playing]", { timeout: 12_000 });
    const remaining = Math.max(1, maxRecordingMs - (performance.now() - startedAt));
    await page
      .waitForSelector("[data-walkthrough-playing]", {
        state: "detached",
        timeout: remaining,
      })
      .catch(() => undefined);
    // Let the last animation frame settle before cutting the loop.
    await page.waitForTimeout(100);
    recording = false;
    await cdp.send("Page.stopScreencast").catch(() => undefined);
    await cdp.detach().catch(() => undefined);

    const video = await encodeFramesToVideo(firstFrame, frames, encoder);
    return { buffers: { poster, video }, fit };
  } finally {
    await context.close().catch(() => undefined);
  }
}

type BakedResult = {
  slug: string;
  dark: ThemeMedia;
  light: ThemeMedia;
  fit: PlaybackFit;
  posterBytes: number;
  videoBytes: number;
};

async function emitOutput(
  slug: string,
  dark: ThemeBuffers,
  light: ThemeBuffers,
  meta: PlaybackMeta,
): Promise<BakedResult> {
  const [darkPoster, darkVideo, lightPoster, lightVideo] = await Promise.all([
    writeMediaFile(slug, "dark", "webp", dark.poster),
    writeMediaFile(slug, "dark", meta.ext, dark.video),
    writeMediaFile(slug, "light", "webp", light.poster),
    writeMediaFile(slug, "light", meta.ext, light.video),
  ]);
  return {
    slug,
    dark: { poster: darkPoster, video: darkVideo },
    light: { poster: lightPoster, video: lightVideo },
    fit: {
      scale: meta.scale,
      cx: meta.cx,
      cy: meta.cy,
      w: meta.w,
      h: meta.h,
    },
    posterBytes: meta.posterBytes,
    videoBytes: meta.videoBytes,
  };
}

async function bakeOne({
  browser,
  origin,
  slug,
  inputKey,
  encoder,
}: {
  browser: Browser;
  origin: string;
  slug: string;
  inputKey: string;
  encoder: VideoEncoder;
}): Promise<BakedResult> {
  const darkRun = await recordTheme({ browser, origin, slug, theme: "dark", encoder });
  const lightRun = await recordTheme({ browser, origin, slug, theme: "light", encoder });
  const meta: PlaybackMeta = {
    ...darkRun.fit,
    ext: encoder.ext,
    posterBytes: darkRun.buffers.poster.length + lightRun.buffers.poster.length,
    videoBytes: darkRun.buffers.video.length + lightRun.buffers.video.length,
  };

  await mkdir(playbackCache, { recursive: true });
  const cachePrefix = path.join(playbackCache, inputKey);
  // Write media files before meta.json so an interrupted build can never leave
  // a cache entry that passes metadata validation with truncated media.
  await Promise.all([
    writeFile(`${cachePrefix}.dark.webp`, darkRun.buffers.poster),
    writeFile(`${cachePrefix}.dark.${encoder.ext}`, darkRun.buffers.video),
    writeFile(`${cachePrefix}.light.webp`, lightRun.buffers.poster),
    writeFile(`${cachePrefix}.light.${encoder.ext}`, lightRun.buffers.video),
  ]);
  await writeFile(`${cachePrefix}.meta.json`, JSON.stringify(meta));
  return emitOutput(slug, darkRun.buffers, lightRun.buffers, meta);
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

// Prefer an already-installed encoder so a 100% cache hit installs nothing.
let encoder = await probeExistingEncoder();
const targetExt: VideoEncoder["ext"] = encoder?.ext ?? "webm";

await mkdir(thumbnails, { recursive: true });
if (!selectedSlugs) {
  for (const file of await readdir(thumbnails)) {
    if (/(?:\.mp4|\.webm|\.webp|\.events\.json)$/.test(file)) {
      await rm(path.join(thumbnails, file), { force: true });
    }
  }
}

const inputKeys = new Map<string, string>();
const results: Array<BakedResult> = [];
const misses: typeof entries = [];
await Promise.all(
  entries.map(async (entry) => {
    const key = await playbackInputHash(entry.slug, entry.variants[0], targetExt);
    inputKeys.set(entry.slug, key);
    const cached =
      process.env.BAKE_REFRESH === "1"
        ? undefined
        : await readCachedPlayback(key, targetExt);
    if (!cached) {
      misses.push(entry);
      return;
    }
    results.push(await emitOutput(entry.slug, cached.dark, cached.light, cached.meta));
  }),
);
if (results.length > 0) {
  console.log(`reused ${results.length}/${entries.length} cached card videos`);
}

let activeExt: VideoEncoder["ext"] = targetExt;
if (misses.length > 0) {
  encoder ??= await resolveVideoEncoder();
  activeExt = encoder.ext;
  if (activeExt !== targetExt) {
    // Recompute miss keys if the newly installed encoder produces a different ext.
    for (const entry of misses) {
      inputKeys.set(
        entry.slug,
        await playbackInputHash(entry.slug, entry.variants[0], activeExt),
      );
    }
  }
  console.log(`baking ${misses.length} card videos with ${encoder.bin} (${activeExt})`);
  const resolvedEncoder = encoder;
  const browser = await launchChromium();
  const { server, origin } = await serveDist();
  let done = 0;

  try {
    await mapLimit(misses, Number(process.env.BAKE_CONCURRENCY ?? 8), async (entry) => {
      const inputKey = inputKeys.get(entry.slug);
      if (!inputKey) {
        throw new Error(`missing playback input key for ${entry.slug}`);
      }
      try {
        results.push(
          await bakeOne({
            browser,
            origin,
            slug: entry.slug,
            inputKey,
            encoder: resolvedEncoder,
          }),
        );
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        throw new Error(`failed to bake ${entry.slug}: ${message}`, { cause: error });
      }
      done += 1;
      if (done % 10 === 0 || done === misses.length) {
        console.log(`baked ${done}/${misses.length} card videos`);
      }
    });
  } finally {
    await browser.close().catch(() => undefined);
    await new Promise<void>((resolve) => {
      server.close(() => resolve());
    });
  }
}

const validCacheFiles = new Set(
  [...inputKeys.values()].flatMap((key) => [
    `${key}.dark.webp`,
    `${key}.dark.${activeExt}`,
    `${key}.light.webp`,
    `${key}.light.${activeExt}`,
    `${key}.meta.json`,
  ]),
);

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
  {
    dark: ThemeMedia;
    light: ThemeMedia;
    scale: number;
    cx: number;
    cy: number;
    w: number;
    h: number;
  }
> = {};
for (const result of results) {
  manifest[result.slug] = {
    dark: result.dark,
    light: result.light,
    ...result.fit,
  };
}

// The media files are content-addressed, so every prerendered page carries the
// tiny manifest. A direct landing on any route can navigate to the home grid
// without losing immutable poster/video URLs.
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

const posterBytes = results.reduce((total, result) => total + result.posterBytes, 0);
const videoBytes = results.reduce((total, result) => total + result.videoBytes, 0);
console.log(
  `baked ${results.length} card previews (dark + light): ` +
    `${(posterBytes / 1024 / 1024).toFixed(2)} MB WebP posters, ` +
    `${(videoBytes / 1024 / 1024).toFixed(2)} MB ${activeExt.toUpperCase()} videos`,
);
