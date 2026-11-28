/**
 * Writes the static production site into dist: one HTML file per route, the
 * source JSON used by Code tabs, llms files, robots, sitemap and OG images.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { catalog, getCategory, isScreen } from "../lib/catalog.ts";
import { highlight } from "../lib/highlight.ts";
import { llmsFull, llmsTxt } from "../lib/llms.ts";
import { renderOgImage } from "../lib/og/card.tsx";
import { absoluteUrl } from "../lib/seo.tsx";
import { siteConfig } from "../lib/site.ts";
import { readRegistryFile } from "../lib/source.ts";
import type { AppRoute } from "../src/routes.tsx";
import type { StaticData } from "../src/static-data.ts";

const dist = path.resolve("dist");
const headMarker = "<!--tuffer-ui:head-->";
const htmlMarker = "<!--tuffer-ui:html-->";
const dataMarker = "<!--tuffer-ui:data-->";

type Route = AppRoute;

/** The exports the prerender consumes from the compiled SSR bundle. Mirrors the
 * signatures of src/entry-server.tsx, which is type-checked against the same
 * AppRoute and StaticData domain types. */
type EntryServerModule = {
  getStaticRoutes: () => Array<AppRoute>;
  loadStaticData: (path: string) => Promise<StaticData>;
  renderApp: (path: string, data: StaticData) => Promise<string>;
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
    typeof value.renderApp === "function"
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
const { getStaticRoutes, loadStaticData, renderApp } = serverModule;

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
  return `<script id="tuffer-ui-data" type="application/json">${json}</script>`;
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
  return `User-Agent: *
Allow: /
Disallow: /source/
Disallow: /r/

Host: ${new URL(siteConfig.url).host}
Sitemap: ${absoluteUrl("/sitemap.xml")}
`;
}

function sitemapXml() {
  const urls = [
    { path: "/", frequency: "weekly", priority: "1" },
    { path: "/components", frequency: "weekly", priority: "0.9" },
    { path: "/docs/installation", frequency: "monthly", priority: "0.8" },
    ...catalog.map((entry) => ({
      path: `/components/${entry.slug}`,
      frequency: "monthly",
      priority: "0.7",
    })),
  ];
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls
  .map(
    (url) => `<url>
<loc>${absoluteUrl(url.path)}</loc>
<changefreq>${url.frequency}</changefreq>
<priority>${url.priority}</priority>
</url>`,
  )
  .join("\n")}
</urlset>
`;
}

async function writeTextArtifacts() {
  await Promise.all([
    writeFile(path.join(dist, "robots.txt"), robotsTxt()),
    writeFile(path.join(dist, "sitemap.xml"), sitemapXml()),
    writeFile(path.join(dist, "llms.txt"), llmsTxt()),
    writeFile(path.join(dist, "llms-full.txt"), llmsFull()),
  ]);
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
      eyebrow: "Free · MIT · shadcn registry",
      title: "Free components for AI interfaces.",
      description:
        "Chats, tool calls, approvals, traces and usage for agents built on Claude, OpenAI and agent SDKs.",
    },
    {
      file: "components/opengraph-image.png",
      eyebrow: `${catalog.length} components`,
      title: "Every component, free",
      description:
        "Chat, tool approvals, plans, traces, memory, usage and charts. Free, with the full source.",
    },
    {
      file: "docs/installation/opengraph-image.png",
      eyebrow: "Getting started",
      title: "Installation",
      description:
        "Theme tokens, the cn helper and motion — then add components with the shadcn CLI.",
    },
    ...catalog.map((entry) => ({
      file: `components/${entry.slug}/opengraph-image.png`,
      eyebrow: getCategory(entry.category).name,
      title: entry.name,
      description: entry.description,
    })),
    ...catalog.filter(isScreen).map((entry) => ({
      file: `screens/${entry.slug}/opengraph-image.png`,
      eyebrow: "Screens",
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

await writeHtml(template);
await writeTextArtifacts();
await writeSources();
await writeOgImages();
