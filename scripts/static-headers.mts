/**
 * Writes dist/_headers for Cloudflare (Workers static assets or Pages). Hashed
 * Vite assets are immutable; registry JSON is CORS-enabled for the shadcn CLI;
 * extensionless source endpoints need their JSON content type set explicitly.
 */
import { writeFileSync } from "node:fs";
import { join } from "node:path";

const root = "dist";

const rules = [
  "/assets/*",
  "  Cache-Control: public, max-age=31536000, immutable",
  "",
  "/thumbnails/*.webp",
  "  Cache-Control: public, max-age=31536000, immutable",
  "",
  "/thumbnails/*.mp4",
  "  Cache-Control: public, max-age=31536000, immutable",
  "",
  "/thumbnails/*.webm",
  "  Cache-Control: public, max-age=31536000, immutable",
  "",
  "/thumbnails/*.html",
  "  Cache-Control: no-cache",
  "",
  "/thumbnails/manifest.json",
  "  Cache-Control: no-cache",
  "",
  "/r/*",
  "  Access-Control-Allow-Origin: *",
  "",
  "/source/*",
  "  Content-Type: application/json; charset=utf-8",
  "",
  "/llms.txt",
  "  X-Robots-Tag: noindex",
  "",
  "/llms-full.txt",
  "  X-Robots-Tag: noindex",
  "",
];

writeFileSync(join(root, "_headers"), rules.join("\n"));
console.log(`Wrote ${root}/_headers`);
