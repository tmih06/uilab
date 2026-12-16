import { describe, expect, it } from "vite-plus/test";
import {
  DEFAULT_STYLE,
  brandForHue,
  brandPresetId,
  hslToRgb,
  isDefaultStyle,
  parseStoredStyle,
  radiusScale,
  relativeLuminance,
  styleVars,
  themeTokensSnippet,
} from "./playground-style";
import type { PlaygroundStyle } from "./playground-style";

const fgRgb = (hex: string): [number, number, number] =>
  hex === "#ffffff" ? [255, 255, 255] : [25, 25, 25];

const style = (patch: Partial<PlaygroundStyle>): PlaygroundStyle => ({
  ...DEFAULT_STYLE,
  ...patch,
});

describe("radiusScale", () => {
  it("follows the site formulas at the default and clamps at zero", () => {
    expect(radiusScale(8)).toEqual({ base: 8, sm: 4, md: 6, lg: 8, xl: 12, x2l: 16 });
    expect(radiusScale(0)).toEqual({ base: 0, sm: 0, md: 0, lg: 0, xl: 4, x2l: 8 });
    expect(radiusScale(24)).toEqual({
      base: 24,
      sm: 20,
      md: 22,
      lg: 24,
      xl: 28,
      x2l: 32,
    });
  });
});

describe("brandForHue", () => {
  it("keeps the site blue relationships at the default hue", () => {
    const brand = brandForHue(217);
    expect(brand.light.brand).toBe("hsl(217 84% 52%)");
    expect(brand.light.foreground).toBe("#ffffff");
    expect(brand.dark.brand).toBe("hsl(217 92% 64%)");
    // Ink beats white on the dark blue (5.5:1 vs 3.2:1), so AA picks ink.
    expect(brand.dark.foreground).toBe("#191919");
  });

  it("holds AA contrast for every hue in both themes", () => {
    for (let hue = 0; hue < 360; hue += 5) {
      const pair = brandForHue(hue);
      for (const side of [pair.light, pair.dark]) {
        const match = side.brand.match(/^hsl\((\d+) (\d+)% (\d+)%\)$/);
        expect(match, `${side.brand} parses`).toBeTruthy();
        const [, h, s, l] = match!;
        const brandLum = relativeLuminance(
          hslToRgb(Number(h), Number(s) / 100, Number(l) / 100),
        );
        const fgLum = relativeLuminance(fgRgb(side.foreground));
        const ratio =
          (Math.max(brandLum, fgLum) + 0.05) / (Math.min(brandLum, fgLum) + 0.05);
        expect(
          ratio,
          `hue ${hue} ${side.brand} on ${side.foreground}`,
        ).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it("picks a readable foreground on light hues", () => {
    // A yellow brand in light mode is too light for white text.
    expect(brandForHue(48).light.foreground).toBe("#191919");
  });

  it("normalizes hues into range", () => {
    expect(brandForHue(360).light.brand).toMatch(/^hsl\(0 /);
    expect(brandForHue(-10).light.brand).toMatch(/^hsl\(350 /);
  });
});

describe("styleVars", () => {
  it("maps a custom style onto the stage custom properties", () => {
    const vars = styleVars(
      style({ radius: 16, font: "serif", textScale: 112, hue: 152 }),
    );
    expect(vars["--pg-radius"]).toBe("1rem");
    expect(vars["--pg-font"]).toContain("Georgia");
    expect(vars["--pg-font-mono"]).toContain("Geist Mono");
    expect(vars["--pg-brand-light"]).toBe("hsl(152 84% 52%)");
    expect(vars["--pg-brand-dark"]).toBe("hsl(152 92% 64%)");
    expect(vars["--pg-zoom"]).toBe("1.12");
  });

  it("uses an exact picked brand colour in both themes", () => {
    const vars = styleVars(style({ brand: "#8f2d56" }));
    expect(vars["--pg-brand-light"]).toBe("#8f2d56");
    expect(vars["--pg-brand-dark"]).toBe("#8f2d56");
    expect(vars["--pg-brand-fg-light"]).toMatch(/^#(?:ffffff|191919)$/);
  });

  it("defaults reproduce the site tokens", () => {
    const vars = styleVars(DEFAULT_STYLE);
    expect(vars["--pg-radius"]).toBe("0.5rem");
    expect(vars["--pg-font"]).toContain("Geist Variable");
    expect(vars["--pg-zoom"]).toBe("1");
  });
});

describe("themeTokensSnippet", () => {
  it("writes the token block for the current values", () => {
    const snippet = themeTokensSnippet(style({ radius: 0, font: "mono", hue: 36 }));
    expect(snippet).toContain("--radius: 0rem;");
    expect(snippet).toContain("--radius-sm: 0rem;");
    expect(snippet).toContain("--radius-xl: 0.25rem;");
    expect(snippet).toContain("--radius-2xl: 0.5rem;");
    expect(snippet).toContain('--font-sans: "Geist Mono Variable"');
    expect(snippet).toContain("--font-mono:");
    expect(snippet).toContain("--brand: hsl(36 84% 52%);");
    expect(snippet).toContain(".dark {");
    expect(snippet).toContain("--brand: hsl(36 92% 64%);");
    // Default text scale stays out of the snippet.
    expect(snippet).not.toContain("font-size");
  });

  it("includes the text scale as a root font-size only when changed", () => {
    expect(themeTokensSnippet(style({ textScale: 112 }))).toContain("font-size: 112%;");
    expect(themeTokensSnippet(DEFAULT_STYLE)).not.toContain("font-size");
  });

  it("puts exactly one declaration on each line", () => {
    // Packed lines clipped off the Usage panel's right edge; the block
    // is pasted from here, so every declaration gets its own line.
    for (const font of ["sans", "serif", "mono", "display"] as const) {
      const lines = themeTokensSnippet(
        style({ radius: 24, font, textScale: 125, hue: 0 }),
      ).split("\n");
      for (const line of lines) {
        if (line.includes(";")) {
          expect(line, line).toMatch(/^ {2}[^;]+;$/);
        }
      }
      expect(lines).toContain("  --radius: 1.5rem;");
      expect(lines).toContain("  --radius-sm: 1.25rem;");
      expect(lines).toContain("  --radius-2xl: 2rem;");
    }
  });
});

describe("parseStoredStyle", () => {
  it("round-trips a stored style", () => {
    const stored = JSON.stringify({
      radius: 20,
      font: "display",
      textScale: 90,
      hue: 340,
      brand: "#0f8b8d",
    });
    expect(parseStoredStyle(stored)).toEqual({
      radius: 20,
      font: "display",
      textScale: 90,
      hue: 340,
      brand: "#0f8b8d",
    });
  });

  it("falls back and clamps per field", () => {
    expect(parseStoredStyle(null)).toEqual(DEFAULT_STYLE);
    expect(parseStoredStyle("not json")).toEqual(DEFAULT_STYLE);
    expect(
      parseStoredStyle(
        JSON.stringify({ radius: 99, font: "comic", textScale: 10, hue: 720 }),
      ),
    ).toEqual({ radius: 24, font: "sans", textScale: 90, hue: 0 });
  });
});

describe("presets and defaults", () => {
  it("matches a preset only at its exact hue", () => {
    expect(brandPresetId(style({ hue: 152 }))).toBe("green");
    expect(brandPresetId(style({ hue: 150 }))).toBeNull();
  });

  it("recognizes the default style", () => {
    expect(isDefaultStyle(DEFAULT_STYLE)).toBe(true);
    expect(isDefaultStyle(style({ radius: 9 }))).toBe(false);
    expect(isDefaultStyle(style({ brand: "#0f8b8d" }))).toBe(false);
  });
});
