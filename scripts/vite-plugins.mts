/** Dev-server middleware: the prerendered pages' data and card thumbnails, rendered on demand. */
import { URL } from "node:url";
import type { Plugin } from "vite-plus";
import { catalog, getEntry } from "../src/lib/catalog.ts";
import { highlight } from "../src/lib/highlight.ts";
import { readRegistryFile } from "../src/lib/source.ts";
import type { StaticData } from "../src/static-data.ts";

/** The one export the dev middleware consumes from src/server-data.ts. */
type ServerDataModule = {
  loadStaticData: (path: string) => Promise<StaticData>;
};

function isServerDataModule(value: unknown): value is ServerDataModule {
  return (
    typeof value === "object" &&
    value !== null &&
    "loadStaticData" in value &&
    typeof value.loadStaticData === "function"
  );
}

/** Dev-only JSON endpoint matching the data embedded in prerendered pages. */
export function staticData(): Plugin {
  return {
    name: "uilab-static-data",
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const requestUrl = req.url;
        if (!requestUrl?.startsWith("/__uilab-static-data")) {
          return next();
        }
        void (async () => {
          try {
            const url = new URL(requestUrl, "http://localhost");
            const pathname = url.searchParams.get("path") ?? "/";
            // ssrLoadModule is untyped because vite serves arbitrary modules;
            // this one is ours, so its shape is validated before use.
            const serverData: unknown = await server.ssrLoadModule("/src/server-data.ts");
            if (!isServerDataModule(serverData)) {
              throw new Error("src/server-data.ts did not export loadStaticData");
            }
            const data = await serverData.loadStaticData(pathname);
            res.statusCode = 200;
            res.setHeader("Content-Type", "application/json; charset=utf-8");
            res.end(JSON.stringify(data));
          } catch (error) {
            console.error(error);
            res.statusCode = 500;
            res.setHeader("Content-Type", "text/plain; charset=utf-8");
            res.end("Failed to load static data");
          }
        })();
      });
    },
  };
}

type ThumbnailModule = {
  renderDemoThumbnail: (slug: string, variant: string) => Promise<string>;
};

function isThumbnailModule(value: unknown): value is ThumbnailModule {
  return (
    typeof value === "object" &&
    value !== null &&
    "renderDemoThumbnail" in value &&
    typeof value.renderDemoThumbnail === "function"
  );
}

export function thumbnails(): Plugin {
  // Dev renders are cached like the baked build output; editing a component
  // drops its thumbnail, editing shared code drops them all.
  const cache = new Map<string, Promise<string>>();

  return {
    name: "uilab-thumbnails",
    configureServer(server) {
      const render = async (slug: string): Promise<string> => {
        const entry = getEntry(slug);
        if (!entry) {
          throw new Error(`Unknown thumbnail: ${slug}`);
        }
        const serverModule: unknown = await server.ssrLoadModule("/src/entry-server.tsx");
        if (!isThumbnailModule(serverModule)) {
          throw new Error("src/entry-server.tsx did not export renderDemoThumbnail");
        }
        return serverModule.renderDemoThumbnail(entry.slug, entry.variants[0]);
      };

      const load = (slug: string) => {
        let cached = cache.get(slug);
        if (!cached) {
          cached = render(slug).catch((error: unknown) => {
            cache.delete(slug);
            throw error;
          });
          cache.set(slug, cached);
        }
        return cached;
      };

      server.watcher.on("change", (file) => {
        const own = /\/registry\/([a-z0-9-]+)\//.exec(file);
        if (own) {
          cache.delete(own[1]);
        } else if (file.includes("/src/")) {
          cache.clear();
        }
      });

      // Render everything once in the background so the first home-page scroll
      // never waits on the dev SSR pipeline.
      server.httpServer?.once("listening", () => {
        void (async () => {
          for (let i = 0; i < catalog.length; i += 4) {
            await Promise.all(
              catalog
                .slice(i, i + 4)
                .map((entry) => load(entry.slug).catch(() => undefined)),
            );
          }
        })();
      });

      server.middlewares.use((req, res, next) => {
        const pathname = req.url?.split("?")[0];
        const match = /^\/thumbnails\/([a-z0-9-]+)\.html$/.exec(pathname ?? "");
        if (!match) {
          return next();
        }
        void (async () => {
          try {
            if (!getEntry(match[1])) {
              res.statusCode = 404;
              res.setHeader("Content-Type", "text/plain; charset=utf-8");
              res.end("Unknown thumbnail");
              return;
            }
            res.statusCode = 200;
            res.setHeader("Content-Type", "text/html; charset=utf-8");
            res.setHeader("Cache-Control", "no-cache");
            res.end(await load(match[1]));
          } catch (error) {
            console.error(error);
            res.statusCode = 500;
            res.setHeader("Content-Type", "text/plain; charset=utf-8");
            res.end("Failed to render thumbnail");
          }
        })();
      });
    },
  };
}

/** Dev-only `/source/:slug` endpoint matching scripts/prerender.mts writeSources(). */
export function sources(): Plugin {
  const cache = new Map<string, Promise<string>>();
  const load = (slug: string) => {
    let cached = cache.get(slug);
    if (!cached) {
      cached = (async () => {
        const code = await readRegistryFile(`${slug}/${slug}.tsx`);
        const html = await highlight(code);
        return JSON.stringify({ code, html });
      })().catch((error: unknown) => {
        cache.delete(slug);
        throw error;
      });
      cache.set(slug, cached);
    }
    return cached;
  };

  return {
    name: "uilab-sources",
    configureServer(server) {
      server.watcher.on("change", (file) => {
        const own = /\/registry\/([a-z0-9-]+)\//.exec(file);
        if (own) {
          cache.delete(own[1]);
        }
      });

      server.middlewares.use((req, res, next) => {
        const pathname = req.url?.split("?")[0];
        const match = /^\/source\/([a-z0-9-]+)$/.exec(pathname ?? "");
        if (!match) {
          return next();
        }
        void (async () => {
          try {
            if (!getEntry(match[1])) {
              res.statusCode = 404;
              res.setHeader("Content-Type", "application/json; charset=utf-8");
              res.end(JSON.stringify({ error: "Unknown component" }));
              return;
            }
            res.statusCode = 200;
            res.setHeader("Content-Type", "application/json; charset=utf-8");
            res.setHeader("Cache-Control", "no-cache");
            res.end(await load(match[1]));
          } catch (error) {
            console.error(error);
            res.statusCode = 500;
            res.setHeader("Content-Type", "application/json; charset=utf-8");
            res.end(JSON.stringify({ error: "Failed to load source" }));
          }
        })();
      });
    },
  };
}
