import "@fontsource-variable/geist";
import "@fontsource-variable/geist-mono";
import "@fontsource/orbitron/700.css";
import "./globals.css";

import { createRoot, hydrateRoot } from "@tanstack/redact/dom-client";
import { App } from "@/src/app";
import { matchRoute, routeElement } from "@/src/routes";
import { emptyStaticData, type StaticData } from "@/src/static-data";

function embeddedData() {
  const element = document.getElementById("tuffer-ui-data");
  if (!element?.textContent) return undefined;
  return JSON.parse(element.textContent) as StaticData;
}

async function devData(pathname: string) {
  try {
    const response = await fetch(
      `/__tuffer-ui-static-data?path=${encodeURIComponent(pathname)}`,
    );
    if (!response.ok) throw new Error(`static data ${response.status}`);
    return (await response.json()) as StaticData;
  } catch (error) {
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
  if (!root) throw new Error("Missing #root");
  const app = (
    <App pathname={pathname} data={data}>
      {element}
    </App>
  );
  if (root.hasChildNodes()) hydrateRoot(root, app, { identifierStrategy: "react" });
  else createRoot(root).render(app);
}

void start();
