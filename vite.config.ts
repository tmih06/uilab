import { fileURLToPath, URL } from "node:url";
import cloudflare from "@cloudflare/oxlint-config";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { redact } from "@tanstack/redact/vite";
import { configDefaults, defineConfig, lazyPlugins } from "vite-plus";
import type { Plugin, PluginOption } from "vite-plus";
import { catalog, getEntry } from "./lib/catalog.ts";
import type { StaticData } from "@/src/static-data";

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
function staticData(): Plugin {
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

function thumbnails(): Plugin {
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
        } else if (/\/(components|lib|src)\//.test(file)) {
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

export default defineConfig({
  lint: {
    extends: [cloudflare],
    env: cloudflare.env,
    ignorePatterns: [
      ...cloudflare.ignorePatterns,
      "build/**",
      "coverage/**",
      "public/r/**",
      "registry.json",
      "dist/**",
      "dist-server/**",
      "out/**",
      ".next/**",
      ".wrangler/**",
      ".swarm/**",
    ],
    jsPlugins: [{ name: "vite-plus", specifier: "vite-plus/oxlint-plugin" }],
    options: { typeAware: true, typeCheck: true },
    overrides: [
      {
        files: ["scripts/**", "vite.config.ts"],
        rules: {
          "no-console": "off",
        },
      },
      {
        files: ["**/*.{ts,tsx,mts,cts}"],
        rules: {
          "no-implied-eval": "off",
          "typescript/no-implied-eval": "error",
        },
      },
    ],
    rules: {
      "vite-plus/prefer-vite-plus-imports": "error",
      // oxlint 1.94 bundled in vite-plus rejects the options
      // @cloudflare/oxlint-config passes to this rule; keep it at error.
      "@typescript-eslint/await-thenable": "error",
      "import/no-anonymous-default-export": "error",
      "jsx-a11y/alt-text": [
        "error",
        {
          elements: ["img"],
          img: ["Image"],
        },
      ],
      "jsx-a11y/aria-props": "error",
      "jsx-a11y/aria-proptypes": "error",
      "jsx-a11y/aria-unsupported-elements": "error",
      "jsx-a11y/role-has-required-aria-props": "error",
      "jsx-a11y/role-supports-aria-props": "error",
      "typescript/no-namespace": "error",
      "typescript/no-this-alias": "error",
      // Previews read the clock and number their own rows while rendering on
      // purpose (relative dates, running word and line counters).
      "react/immutability": "off",
      "react/purity": "off",

      "no-caller": "error",
      "no-extend-native": "error",
      "no-iterator": "error",
      "no-proto": "error",
      "no-template-curly-in-string": "error",
      "no-unassigned-vars": "error",
      "no-unmodified-loop-condition": "error",
      "oxc/bad-array-method-on-arguments": "error",
      "oxc/bad-match-all-arg": "error",
      "oxc/erasing-op": "error",
      "oxc/no-this-in-exported-function": "error",
      "oxc/only-used-in-recursion": "error",
      "promise/no-new-statics": "error",
      "react/iframe-missing-sandbox": "error",
      "react/no-unstable-nested-components": ["error", { allowAsProps: true }],
      "typescript/no-base-to-string": "error",
      "typescript/no-meaningless-void-operator": "error",
      "typescript/no-redundant-type-constituents": "error",
      "typescript/no-unnecessary-template-expression": "error",
      "typescript/no-unnecessary-type-arguments": "error",
      "typescript/no-unnecessary-type-conversion": "error",
      "typescript/no-unsafe-enum-comparison": "error",
      "typescript/no-useless-default-assignment": "error",
      "typescript/no-useless-empty-export": "error",
      "typescript/restrict-template-expressions": "error",
      "unicorn/no-accessor-recursion": "error",
      "unicorn/no-await-in-promise-methods": "error",
      "unicorn/no-confusing-array-with": "error",
      "unicorn/no-empty-file": "error",
      "unicorn/no-new-array": "error",
      "unicorn/no-single-promise-in-promise-methods": "error",
      "unicorn/no-unnecessary-await": "error",
      "unicorn/no-useless-fallback-in-spread": "error",
      "unicorn/no-useless-length-check": "error",

      "import/no-cycle": "warn",
      "import/no-empty-named-blocks": "error",
      "typescript/consistent-type-exports": "warn",
      "typescript/prefer-includes": "warn",
      "typescript/prefer-string-starts-ends-with": "warn",
      "typescript/require-await": "warn",
      "unicorn/no-thenable": "warn",
      "unicorn/prefer-array-find": "warn",
      "unicorn/require-post-message-target-origin": "warn",

      "jsx-a11y/anchor-has-content": "error",
      "jsx-a11y/anchor-is-valid": "error",
      "jsx-a11y/aria-activedescendant-has-tabindex": "error",
      "jsx-a11y/aria-role": "error",
      "jsx-a11y/autocomplete-valid": "error",
      "jsx-a11y/heading-has-content": "error",
      "jsx-a11y/html-has-lang": "error",
      "jsx-a11y/iframe-has-title": "error",
      "jsx-a11y/img-redundant-alt": "error",
      "jsx-a11y/label-has-associated-control": "error",
      "jsx-a11y/lang": "error",
      "jsx-a11y/media-has-caption": "error",
      "jsx-a11y/mouse-events-have-key-events": "error",
      "jsx-a11y/no-access-key": "error",
      "jsx-a11y/no-aria-hidden-on-focusable": "error",
      "jsx-a11y/no-distracting-elements": "error",
      "jsx-a11y/no-interactive-element-to-noninteractive-role": "error",
      "jsx-a11y/no-redundant-roles": "error",
      "jsx-a11y/scope": "error",
      "jsx-a11y/tabindex-no-positive": "error",
    },
  },
  fmt: {
    semi: true,
    singleQuote: false,
    trailingComma: "all",
    printWidth: 90,
    sortPackageJson: false,
    sortTailwindcss: {
      stylesheet: "./src/globals.css",
      functions: ["cn", "clsx"],
    },
    ignorePatterns: ["bun.lock", "registry.json"],
  },
  test: {
    exclude: [...configDefaults.exclude, ".swarm/**", "dist-server/**", "e2e/**"],
  },
  plugins: lazyPlugins((): Array<PluginOption> => [
    react(),
    // Native React owns static prerendering; Redact owns the smaller browser runtime.
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- redact's vite plugin types return any
    redact({ environments: ["client"] }) as PluginOption,
    tailwindcss(),
    staticData(),
    thumbnails(),
  ]),
  resolve: {
    alias: {
      "@": fileURLToPath(new URL(".", import.meta.url)),
    },
  },
});
