/**
 * Writes the static production site into dist: one HTML file per route, the
 * source JSON used by Code tabs, llms files, robots, sitemap and OG images.
 */
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { catalog, getCategory } from "../src/lib/catalog.ts";
import { highlight } from "../src/lib/highlight.ts";
import { llmsFull, llmsTxt } from "../src/lib/llms.ts";
import { renderOgImage } from "../src/lib/og/card.tsx";
import { absoluteUrl } from "../src/lib/seo.tsx";
import { siteConfig } from "../src/lib/site.ts";
import { readRegistryFile } from "../src/lib/source.ts";
import type { AppRoute } from "../src/routes.tsx";
import type { StaticData } from "../src/static-data.ts";

const dist = path.resolve("dist");
const headMarker = "<!--uilab:head-->";
const htmlMarker = "<!--uilab:html-->";
const dataMarker = "<!--uilab:data-->";

type Route = AppRoute;

/** The exports the prerender consumes from the compiled SSR bundle. Mirrors the
 * signatures of src/entry-server.tsx, which is type-checked against the same
 * AppRoute and StaticData domain types. */
type EntryServerModule = {
  getStaticRoutes: () => Array<AppRoute>;
  loadStaticData: (path: string) => Promise<StaticData>;
  renderApp: (path: string, data: StaticData) => Promise<string>;
  renderDemoThumbnail: (slug: string, variant: string) => Promise<string>;
};

function isEntryServerModule(value: unknown): value is EntryServerModule {
  return (
    typeof value === "object" &&
    value !== null &&
    "getStaticRoutes" in value &&
    typeof value.getStaticRoutes === "function" &&
    "loadStaticData" in value &&
    typeof value.loadStaticData === "function" &&
    "renderApp" in value &&
    typeof value.renderApp === "function" &&
    "renderDemoThumbnail" in value &&
    typeof value.renderDemoThumbnail === "function"
  );
}

// The bundle is the compiled twin of src/entry-server.tsx, loaded by file URL
// because it only exists after the SSR build step.
const serverModule: unknown = await import(
  pathToFileURL(path.resolve("dist-server/entry-server.js")).href
);
if (!isEntryServerModule(serverModule)) {
  throw new Error("dist-server/entry-server.js is missing the prerender exports");
}
const { getStaticRoutes, loadStaticData, renderApp, renderDemoThumbnail } = serverModule;

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function headForRoute(route: Route) {
  const { metadata } = route;
  const title = escapeHtml(metadata.title);
  const description = escapeHtml(metadata.description);
  const canonical = metadata.canonicalPath
    ? `\n<link rel="canonical" href="${escapeHtml(absoluteUrl(metadata.canonicalPath))}" />`
    : "";
  const url = absoluteUrl(metadata.canonicalPath ?? route.path);
  const image = metadata.image ? absoluteUrl(metadata.image) : undefined;
  const robots = metadata.noindex ? "noindex, follow" : "index, follow";
  return `
<title>${title}</title>
<meta name="description" content="${description}" />
<meta name="robots" content="${robots}" />${canonical}
<meta property="og:title" content="${title}" />
<meta property="og:description" content="${description}" />
<meta property="og:url" content="${escapeHtml(url)}" />
<meta property="og:site_name" content="${escapeHtml(siteConfig.name)}" />
<meta property="og:type" content="website" />
<meta name="twitter:card" content="summary_large_image" />
<meta name="twitter:title" content="${title}" />
<meta name="twitter:description" content="${description}" />${
    image
      ? `
<meta property="og:image" content="${escapeHtml(image)}" />
<meta property="og:image:type" content="image/png" />
<meta property="og:image:width" content="1200" />
<meta property="og:image:height" content="630" />
<meta property="og:image:alt" content="${escapeHtml(metadata.imageAlt ?? siteConfig.name)}" />
<meta name="twitter:image" content="${escapeHtml(image)}" />
<meta name="twitter:image:alt" content="${escapeHtml(metadata.imageAlt ?? siteConfig.name)}" />`
      : ""
  }`;
}

function outputPath(route: Route) {
  if (route.kind === "not-found") {
    return path.join(dist, "404.html");
  }
  if (route.path === "/") {
    return path.join(dist, "index.html");
  }
  return path.join(dist, `${route.path.replace(/^\//, "")}.html`);
}

function jsonScript(data: unknown) {
  const json = JSON.stringify(data)
    .replaceAll("<", String.raw`\u003c`)
    .replaceAll("\u2028", String.raw`\u2028`)
    .replaceAll("\u2029", String.raw`\u2029`);
  return `<script id="uilab-data" type="application/json">${json}</script>`;
}

async function mapLimit<T>(
  items: Array<T>,
  limit: number,
  worker: (item: T, index: number) => Promise<void>,
) {
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (next < items.length) {
        const index = next++;
        await worker(items[index], index);
      }
    }),
  );
}

async function writeHtml(template: string) {
  const routes = getStaticRoutes();
  let done = 0;
  await mapLimit(routes, 4, async (route) => {
    try {
      const data = await loadStaticData(route.path);
      const appHtml = await renderApp(route.path, data);
      const html = template
        .replace(headMarker, headForRoute(route))
        .replace(htmlMarker, appHtml)
        .replace(dataMarker, jsonScript(data));
      const file = outputPath(route);
      await mkdir(path.dirname(file), { recursive: true });
      await writeFile(file, html);
      done += 1;
      if (done % 20 === 0) {
        console.log(`prerendered ${done}/${routes.length} pages`);
      }
    } catch (error) {
      throw new Error(
        `Failed to prerender ${route.path}: ${error instanceof Error ? error.stack || error.message : String(error)}`,
        { cause: error },
      );
    }
  });
  console.log(`prerendered ${routes.length} pages`);
}

function robotsTxt() {
  // Deliberate policy: AI training and AI search/citation crawlers may read the
  // public documentation. Machine endpoints stay disallowed for every agent.
  const aiAgents = [
    "GPTBot",
    "OAI-SearchBot",
    "ChatGPT-User",
    "ClaudeBot",
    "Claude-SearchBot",
    "PerplexityBot",
    "Perplexity-User",
    "DuckAssistBot",
    "Google-Extended",
    "Applebot-Extended",
    "Meta-ExternalAgent",
    "CCBot",
  ];
  return `${aiAgents.map((agent) => `User-Agent: ${agent}`).join("\n")}
Allow: /
Disallow: /source/
Disallow: /r/

User-Agent: *
Allow: /
Disallow: /source/
Disallow: /r/

Sitemap: ${absoluteUrl("/sitemap.xml")}
`;
}

function gitOutput(args: Array<string>) {
  const result = spawnSync("git", args, { encoding: "utf8" });
  return result.status === 0 ? result.stdout.trim() : "";
}

// Tree-wide normalization commits that touched registry file headers/formatting
// without changing the component content rendered into documentation pages.
const nonContentRegistryCommits = new Set([
  "2832faeb22787e5e0382be1be09d138377aa92d1",
  "c46fc07eb2dd07e6575ce99522725d3803cfda23",
]);

function latestContentDate(file: string, ignoreRegistryNormalizations: boolean) {
  const commits = gitOutput(["log", "--format=%H%x1f%cs", "--", file])
    .split("\n")
    .flatMap((line) => {
      const [hash, date] = line.split("\u001f");
      return hash && date ? [{ hash, date }] : [];
    });
  const commit = commits.find(
    ({ hash }) => !ignoreRegistryNormalizations || !nonContentRegistryCommits.has(hash),
  );
  return commit?.date;
}

/** Latest content commit date for the files that substantively shape a page.
 * Dirty files count as modified today because the current build contains them. */
function contentLastmod(paths: Array<string>) {
  const existing = paths.filter((file) => existsSync(file));
  if (existing.length === 0) {
    return undefined;
  }
  if (gitOutput(["status", "--porcelain", "--", ...existing])) {
    return new Date().toISOString().slice(0, 10);
  }
  const registryContent = existing.some((file) => file.startsWith("registry/"));
  const dates = existing
    .flatMap((file) => {
      const date = latestContentDate(file, registryContent);
      return date ? [date] : [];
    })
    .sort();
  return dates.at(-1);
}

function sitemapXml() {
  const urls = [
    {
      path: "/",
      lastmod: contentLastmod(["src/pages/home.tsx", "src/lib/catalog.ts"]),
    },
    {
      path: "/components",
      lastmod: contentLastmod(["src/pages/components-index.tsx", "src/lib/catalog.ts"]),
    },
    {
      path: "/docs/installation",
      lastmod: contentLastmod([
        "src/pages/installation.tsx",
        "src/lib/installation.ts",
        "src/lib/theme-tokens.ts",
        "src/globals.css",
      ]),
    },
    {
      path: "/about",
      lastmod: contentLastmod(["src/pages/about.tsx", "src/lib/site.ts"]),
    },
    ...catalog.map((entry) => ({
      path: `/components/${entry.slug}`,
      lastmod: contentLastmod([`registry/${entry.slug}`]),
    })),
  ];
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls
  .map(
    (url) => `<url>
<loc>${absoluteUrl(url.path)}</loc>${
      url.lastmod
        ? `
<lastmod>${url.lastmod}</lastmod>`
        : ""
    }
</url>`,
  )
  .join("\n")}
</urlset>
`;
}

/** Permanent canonicalization rules for the static-assets platform. They are
 * explicit because Cloudflare html_handling otherwise normalizes with 307. */
function redirectsTxt(routes: Array<Route>) {
  const lines = ["/index.html / 301"];
  for (const route of routes) {
    if (route.path === "/") {
      continue;
    }
    lines.push(
      `${route.path}/ ${route.path} 301`,
      `${route.path}.html ${route.path} 301`,
    );
  }
  return `${lines.join("\n")}\n`;
}

async function writeTextArtifacts() {
  await Promise.all([
    writeFile(path.join(dist, "robots.txt"), robotsTxt()),
    writeFile(path.join(dist, "sitemap.xml"), sitemapXml()),
    writeFile(path.join(dist, "llms.txt"), llmsTxt()),
    writeFile(path.join(dist, "llms-full.txt"), llmsFull()),
    writeFile(path.join(dist, "_redirects"), redirectsTxt(getStaticRoutes())),
  ]);
}

async function writeThumbnails() {
  const directory = path.join(dist, "thumbnails");
  await mkdir(directory, { recursive: true });
  await mapLimit(catalog, 8, async (entry) => {
    const html = await renderDemoThumbnail(entry.slug, entry.variants[0]);
    await writeFile(path.join(directory, `${entry.slug}.html`), html);
  });
  console.log(`wrote ${catalog.length} thumbnails`);
}

async function writeSources() {
  await mkdir(path.join(dist, "source"), { recursive: true });
  await mapLimit(catalog, 8, async (entry) => {
    const code = await readRegistryFile(`${entry.slug}/${entry.slug}.tsx`);
    const html = await highlight(code);
    await writeFile(
      path.join(dist, "source", entry.slug),
      JSON.stringify({ code, html }),
    );
  });
  console.log(`wrote ${catalog.length} source files`);
}

async function writeOgImages() {
  const images = [
    {
      file: "opengraph-image.png",
      eyebrow: "Personal UI lab",
      title: "Components I reuse and try out.",
      description: "My workbench for frequently used components and new ideas.",
    },
    {
      file: "components/opengraph-image.png",
      eyebrow: `${catalog.length} components`,
      title: "Components",
      description: "Everything in the lab: the ones I reuse and the ones I'm trying out.",
    },
    {
      file: "docs/installation/opengraph-image.png",
      eyebrow: "Getting started",
      title: "Installation",
      description:
        "Theme tokens, the cn helper and motion — then add components with the shadcn CLI.",
    },
    {
      file: "about/opengraph-image.png",
      eyebrow: "About",
      title: "Maintained by @tmih06",
      description: "A place to keep frequently used components and try out new things.",
    },
    ...catalog.map((entry) => ({
      file: `components/${entry.slug}/opengraph-image.png`,
      eyebrow: getCategory(entry.category).name,
      title: entry.name,
      description: entry.description,
    })),
  ];
  await mapLimit(images, 4, async (image) => {
    const file = path.join(dist, image.file);
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, await renderOgImage(image));
  });
  console.log(`wrote ${images.length} Open Graph images`);
}

const template = await readFile(path.join(dist, "index.html"), "utf8");
for (const marker of [headMarker, htmlMarker, dataMarker]) {
  if (!template.includes(marker)) {
    throw new Error(`Vite HTML template is missing ${marker}`);
  }
}

const profileArg = process.argv.find((arg) => arg.startsWith("--profile="));
const artifactProfile = profileArg?.slice("--profile=".length) ?? "full";
if (artifactProfile !== "full" && artifactProfile !== "e2e") {
  throw new Error(`Unknown prerender artifact profile: ${artifactProfile}`);
}

await writeHtml(template);
await writeThumbnails();
await writeTextArtifacts();
// Browser tests exercise pages and card thumbnails, not generated source
// payloads or social images. Production keeps the default full profile.
if (artifactProfile === "full") {
  await writeSources();
  await writeOgImages();
}
