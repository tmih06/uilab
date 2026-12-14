import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Resvg } from "@resvg/resvg-js";
import satori from "satori";
import { siteConfig } from "@/lib/site";

export const ogSize = { width: 1200, height: 630 };

// Images are rendered at build time, so fonts and the mark are read from disk.
const read = (path: string) => readFileSync(join(process.cwd(), path));
const fonts = [
  {
    name: "Orbitron",
    data: read("src/lib/og/fonts/Orbitron-Bold.ttf"),
    weight: 700 as const,
  },
  {
    name: "Geist",
    data: read("src/lib/og/fonts/Geist-Regular.ttf"),
    weight: 400 as const,
  },
  {
    name: "Geist",
    data: read("src/lib/og/fonts/Geist-SemiBold.ttf"),
    weight: 600 as const,
  },
];
const mark = `data:image/png;base64,${read("public/icon.png").toString("base64")}`;
const host = new URL(siteConfig.url).host;

/** Shared OG layout: the stone mark and wordmark, then eyebrow, title and description. */
export async function renderOgImage({
  eyebrow,
  title,
  description,
}: {
  eyebrow: string;
  title: string;
  description: string;
}) {
  const svg = await satori(
    <div
      style={{
        width: "100%",
        height: "100%",
        boxSizing: "border-box",
        overflow: "hidden",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: 72,
        background: "#0b0b0b",
        color: "#f5f5f5",
        fontFamily: "Geist",
      }}
    >
      <div
        style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          {}
          <img src={mark} width={48} height={48} alt="" />
          <div
            style={{
              fontFamily: "Orbitron",
              fontWeight: 700,
              fontSize: 34,
              letterSpacing: 3,
            }}
          >
            {siteConfig.name}
          </div>
        </div>
        <div style={{ fontSize: 24, color: "#8a8a8a" }}>{host}</div>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
        <div style={{ fontSize: 24, color: "#4489ff" }}>{eyebrow}</div>
        <div
          style={{
            fontSize: 76,
            fontWeight: 600,
            letterSpacing: -2.5,
            lineHeight: 1.05,
            maxWidth: 1000,
          }}
        >
          {title}
        </div>
        <div style={{ fontSize: 30, color: "#a3a3a3", lineHeight: 1.4, maxWidth: 980 }}>
          {description}
        </div>
      </div>
    </div>,
    { ...ogSize, fonts },
  );
  return new Resvg(svg, { fitTo: { mode: "width", value: ogSize.width } })
    .render()
    .asPng();
}
