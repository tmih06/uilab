import "@fontsource-variable/geist";
import "@fontsource-variable/geist-mono";
import "@fontsource/orbitron/700.css";
import "./globals.css";

import { createRoot, hydrateRoot } from "@tanstack/redact/dom-client";
import { startSmoothScroll } from "@/lib/smooth-scroll";
import { App } from "@/src/app";
import { matchRoute, routeElement } from "@/src/routes";
import { emptyStaticData } from "@/src/static-data";
import type { StaticData } from "@/src/static-data";

/**
 * The payload is written by our own prerender or dev middleware from the typed
 * StaticData object, so the boundary check verifies the shape it can actually
 * corrupt: that it is an object carrying a well-formed stars field.
 */
function isStaticData(value: unknown): value is StaticData {
  if (typeof value !== "object" || value === null || !("stars" in value)) {
    return false;
  }
  return value.stars === null || typeof value.stars === "number";
}

function parseStaticData(text: string): StaticData | undefined {
  try {
    const parsed: unknown = JSON.parse(text);
    return isStaticData(parsed) ? parsed : undefined;
  } catch {
    return undefined;
  }
}

function embeddedData() {
  const element = document.getElementById("uilab-data");
  if (!element?.textContent) {
    return undefined;
  }
  return parseStaticData(element.textContent);
}

async function devData(pathname: string) {
  try {
    const response = await fetch(
      `/__uilab-static-data?path=${encodeURIComponent(pathname)}`,
    );
    if (!response.ok) {
      throw new Error(`static data ${response.status}`);
    }
    const parsed: unknown = await response.json();
    return isStaticData(parsed) ? parsed : emptyStaticData;
  } catch (error) {
    // oxlint-disable-next-line no-console -- surfaced boot diagnostics are intentional
    console.error("Failed to load route data", error);
    return emptyStaticData;
  }
}

async function start() {
  const pathname = window.location.pathname;
  const embedded = embeddedData();
  const [data, element] = await Promise.all([
    embedded ?? (import.meta.env.DEV ? devData(pathname) : emptyStaticData),
    routeElement(matchRoute(pathname)),
  ]);
  const root = document.getElementById("root");
  if (!root) {
    throw new Error("Missing #root");
  }
  const app = (
    <App pathname={pathname} data={data}>
      {element}
    </App>
  );
  if (root.hasChildNodes()) {
    hydrateRoot(root, app, { identifierStrategy: "react" });
  } else {
    createRoot(root).render(app);
  }
}

await start();
startSmoothScroll();
