import { fileURLToPath, URL } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { redact } from "@tanstack/redact/vite";
import { defineConfig, type Plugin } from "vite";

/** Dev-only JSON endpoint matching the data embedded in prerendered pages. */
function staticData(): Plugin {
  return {
    name: "tuffer-ui-static-data",
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (!req.url?.startsWith("/__tuffer-ui-static-data")) return next();
        void (async () => {
          try {
            const url = new URL(req.url!, "http://localhost");
            const pathname = url.searchParams.get("path") ?? "/";
            const module = await server.ssrLoadModule("/src/server-data.ts");
            const data = await module.loadStaticData(pathname);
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
