/** Dev-server middleware: the prerendered pages' data and card thumbnails, rendered on demand. */
import { createReadStream, existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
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

  const bakedDir = path.resolve("dist/thumbnails");
  const mediaMime = new Map([
    [".webp", "image/webp"],
    [".mp4", "video/mp4"],
    [".webm", "video/webm"],
    [".json", "application/json; charset=utf-8"],
  ]);

  return {
    name: "uilab-thumbnails",
    transformIndexHtml(html, ctx) {
      if (!ctx.server) {
        return html;
      }
      const manifestPath = path.join(bakedDir, "manifest.json");
      if (!existsSync(manifestPath)) {
        return html;
      }
      try {
        const serialized = readFileSync(manifestPath, "utf8").trim();
        if (!serialized) {
          return html;
        }
        return html.replace(
          "</head>",
          `<script>window.__uilabThumbnails=${serialized};</script></head>`,
        );
      } catch {
        return html;
      }
    },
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
        const mediaMatch = /^\/thumbnails\/([a-z0-9.-]+\.(?:webp|mp4|webm|json))$/.exec(
          pathname ?? "",
        );
        if (mediaMatch) {
          const file = path.resolve(bakedDir, mediaMatch[1]);
          if (file.startsWith(bakedDir) && existsSync(file) && statSync(file).isFile()) {
            const size = statSync(file).size;
            const ext = path.extname(file);
            const contentType = mediaMime.get(ext) ?? "application/octet-stream";
            const range = req.headers.range;
            if (range) {
              const parts = /^bytes=(\d*)-(\d*)$/.exec(range);
              if (parts) {
                const start = parts[1] ? Number(parts[1]) : 0;
                const end = parts[2] ? Math.min(Number(parts[2]), size - 1) : size - 1;
                if (start <= end && start < size) {
                  res.statusCode = 206;
                  res.setHeader("Content-Type", contentType);
                  res.setHeader("Accept-Ranges", "bytes");
                  res.setHeader("Content-Range", `bytes ${start}-${end}/${size}`);
                  res.setHeader("Content-Length", String(end - start + 1));
                  createReadStream(file, { start, end }).pipe(res);
                  return;
                }
              }
            }
            res.statusCode = 200;
            res.setHeader("Content-Type", contentType);
            res.setHeader("Accept-Ranges", "bytes");
            res.setHeader("Content-Length", String(size));
            createReadStream(file).pipe(res);
            return;
          }
        }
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

type AstRecord = { readonly [key: string]: AstValue };

type AstValue =
  | string
  | number
  | boolean
  | null
  | undefined
  | ReadonlyArray<AstValue>
  | AstRecord;

const isAstRecord = (value: unknown): value is AstRecord =>
  typeof value === "object" && value !== null;

const astNumber = (node: AstRecord, key: string): number | undefined => {
  const val = node[key];
  return typeof val === "number" ? val : undefined;
};

const astString = (node: AstRecord, key: string): string | undefined => {
  const val = node[key];
  return typeof val === "string" ? val : undefined;
};

const isComponentName = (name: string) =>
  /^[A-Z][A-Za-z0-9]*$/.test(name) && /[a-z]/.test(name);

function collectBoundNames(pattern: unknown, out: Array<string>) {
  if (!isAstRecord(pattern)) {
    return;
  }
  const type = astString(pattern, "type");
  if (type === "Identifier") {
    const name = astString(pattern, "name");
    if (name) {
      out.push(name);
    }
    return;
  }
  if (type === "ObjectPattern" && Array.isArray(pattern.properties)) {
    for (const prop of pattern.properties) {
      if (isAstRecord(prop)) {
        collectBoundNames(prop.value ?? prop.argument, out);
      }
    }
    return;
  }
  if (type === "ArrayPattern" && Array.isArray(pattern.elements)) {
    for (const el of pattern.elements) {
      collectBoundNames(el, out);
    }
    return;
  }
  if ((type === "AssignmentPattern" || type === "RestElement") && pattern.left) {
    collectBoundNames(pattern.left, out);
  }
}

function wrapStmt(local: string, exported: string, slug: string): string {
  const safeLocal = `__pg_export_${exported}`;
  return `const ${safeLocal} = __wrapPlayground(${local}, ${JSON.stringify(slug)}, ${JSON.stringify(exported)});\nexport { ${safeLocal} as ${exported} };`;
}

/**
 * Wraps registry component exports in the site bundle so any prop in `docs.ts`
 * can be inspected and overridden dynamically from the detail canvas without
 * modifying installable `registry/` source files on disk.
 */
export function playgroundProps(): Plugin {
  return {
    name: "uilab-playground-props",
    enforce: "post",
    transform(code, id) {
      const normalized = id.replaceAll("\\", "/").split("?")[0];
      const match = /\/registry\/([a-z0-9-]+)\/\1\.tsx$/.exec(normalized);
      if (!match) {
        return null;
      }
      const slug = match[1];
      if (
        slug === "recipes" ||
        slug === "motion-tokens" ||
        slug.startsWith("use-") ||
        code.includes("__wrapPlayground")
      ) {
        return null;
      }

      let ast: unknown;
      try {
        ast = this.parse(code);
      } catch {
        return null;
      }
      if (!isAstRecord(ast) || !Array.isArray(ast.body)) {
        return null;
      }

      const edits: Array<{ start: number; end: number; text: string }> = [];
      const tail: Array<string> = [];
      let wrappedCount = 0;
      let insertAt = 0;

      for (const stmt of ast.body) {
        if (!isAstRecord(stmt)) {
          continue;
        }
        const stmtType = astString(stmt, "type");
        const end = astNumber(stmt, "end");
        if (
          stmtType === "ExpressionStatement" &&
          typeof stmt.directive === "string" &&
          end !== undefined
        ) {
          insertAt = end;
          continue;
        }
        if (stmtType !== "ExportNamedDeclaration") {
          continue;
        }
        const start = astNumber(stmt, "start");
        if (start === undefined || end === undefined) {
          continue;
        }

        const decl = isAstRecord(stmt.declaration) ? stmt.declaration : null;
        if (decl) {
          const declStart = astNumber(decl, "start");
          if (declStart === undefined) {
            continue;
          }
          const declType = astString(decl, "type");
          const names: Array<string> = [];
          if (
            (declType === "FunctionDeclaration" || declType === "ClassDeclaration") &&
            isAstRecord(decl.id)
          ) {
            const name = astString(decl.id, "name");
            if (name) {
              names.push(name);
            }
          } else if (
            declType === "VariableDeclaration" &&
            Array.isArray(decl.declarations)
          ) {
            for (const d of decl.declarations) {
              if (isAstRecord(d)) {
                collectBoundNames(d.id, names);
              }
            }
          }
          if (names.length === 0) {
            continue;
          }
          edits.push({ start, end: declStart, text: "" });
          for (const name of names) {
            if (isComponentName(name)) {
              wrappedCount += 1;
              tail.push(wrapStmt(name, name, slug));
            } else {
              tail.push(`export { ${name} };`);
            }
          }
          continue;
        }

        const specifiers = Array.isArray(stmt.specifiers) ? stmt.specifiers : [];
        const source = isAstRecord(stmt.source)
          ? astString(stmt.source, "value")
          : undefined;
        if (specifiers.length === 0) {
          continue;
        }

        const parsedSpecs: Array<{ local: string; exported: string }> = [];
        for (const spec of specifiers) {
          if (!isAstRecord(spec)) {
            continue;
          }
          const localNode = isAstRecord(spec.local) ? spec.local : null;
          const exportedNode = isAstRecord(spec.exported) ? spec.exported : null;
          const local = localNode
            ? (astString(localNode, "name") ?? astString(localNode, "value"))
            : undefined;
          const exported = exportedNode
            ? (astString(exportedNode, "name") ?? astString(exportedNode, "value"))
            : undefined;
          if (local && exported) {
            parsedSpecs.push({ local, exported });
          }
        }
        if (parsedSpecs.length === 0) {
          continue;
        }

        if (source !== undefined) {
          const lines: Array<string> = [];
          for (const { local, exported } of parsedSpecs) {
            if (isComponentName(exported)) {
              wrappedCount += 1;
              const tmp = `__pg_src_${exported}`;
              lines.push(
                `import { ${local} as ${tmp} } from ${JSON.stringify(source)};`,
                `export const ${exported} = __wrapPlayground(${tmp}, ${JSON.stringify(slug)}, ${JSON.stringify(exported)});`,
              );
            } else {
              lines.push(
                `export { ${local === exported ? exported : `${local} as ${exported}`} } from ${JSON.stringify(source)};`,
              );
            }
          }
          edits.push({ start, end, text: lines.join("\n") });
        } else {
          edits.push({ start, end, text: "" });
          for (const { local, exported } of parsedSpecs) {
            if (isComponentName(exported)) {
              wrappedCount += 1;
              tail.push(wrapStmt(local, exported, slug));
            } else {
              tail.push(
                `export { ${local === exported ? exported : `${local} as ${exported}`} };`,
              );
            }
          }
        }
      }

      if (wrappedCount === 0) {
        return null;
      }

      edits.push({
        start: insertAt,
        end: insertAt,
        text: `${insertAt > 0 ? "\n" : ""}import { __wrapPlayground } from "@/lib/playground-runtime";\n`,
      });
      edits.sort((a, b) => b.start - a.start || b.end - a.end);

      let out = code;
      for (const edit of edits) {
        out = out.slice(0, edit.start) + edit.text + out.slice(edit.end);
      }
      if (tail.length > 0) {
        out = `${out}\n${tail.join("\n")}\n`;
      }
      return { code: out, map: null };
    },
  };
}
