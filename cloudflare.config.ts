import { defineConfig } from "cf/config";

export default defineConfig({
  accountId: "9d40a6afe89a10a8078cea42ee51fe6c",
  worker: {
    name: "uilab",
    compatibilityDate: "2026-10-01",
    workersDev: false,
    assets: {
      notFoundHandling: "404-page",
    },
    observability: {
      enabled: true,
      headSamplingRate: 1,
    },
  },
});
