import { fileURLToPath, URL } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { redact } from "@tanstack/redact/vite";
import { defineConfig } from "vite";
import type { Plugin } from "vite";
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
    name: "tuffer-ui-static-data",
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const requestUrl = req.url;
        if (!requestUrl?.startsWith("/__tuffer-ui-static-data")) {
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

export default defineConfig({
  plugins: [
    react(),
    // Native React owns static prerendering; Redact owns the smaller browser runtime.
    redact({ environments: ["client"] }),
    tailwindcss(),
    staticData(),
  ],
  resolve: {
    alias: {
      "@": fileURLToPath(new URL(".", import.meta.url)),
    },
  },
});
