import "@fontsource-variable/geist";
import "@fontsource-variable/geist-mono";
import "@fontsource/orbitron/700.css";
import "./globals.css";

import { createRoot, hydrateRoot } from "@tanstack/redact/dom-client";
import { App } from "@/src/app";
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
  const data =
    embeddedData() ?? (import.meta.env.DEV ? await devData(pathname) : emptyStaticData);
  const root = document.getElementById("root");
  if (!root) throw new Error("Missing #root");
  const app = <App pathname={pathname} data={data} />;
  if (root.hasChildNodes()) hydrateRoot(root, app, { identifierStrategy: "react" });
  else createRoot(root).render(app);
}

void start();
