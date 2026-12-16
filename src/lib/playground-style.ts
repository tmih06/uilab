/**
 * The playground's universal style (theme) choices. These map onto the
 * site's real design tokens (`--radius` family, `--font-sans`, `--brand`)
 * scoped to the demo stage, so the demo shows what an installed component
 * would look like after editing those tokens. Only token-driven knobs are
 * offered: density, border width and shadows have no tokens (spacing and
 * radii are hardcoded per component, frames are borderless by design), so
 * controls for them would do nothing.
 */

export type StyleFont = "sans" | "serif" | "mono" | "display";

export type PlaygroundStyle = {
  /** Corner radius base in px; derived radii follow the site formulas. */
  radius: number;
  /** Which bundled font stack the demo text inherits. */
  font: StyleFont;
  /** Text (and demo) scale in percent, applied as zoom on the stage. */
  textScale: number;
  /** Brand hue, 0-359. Saturation and lightness follow the site defaults. */
  hue: number;
  /** Exact brand colour picked in the playground. Falls back to `hue` when absent. */
  brand?: string;
};

export const DEFAULT_STYLE: PlaygroundStyle = {
  radius: 8,
  font: "sans",
  textScale: 100,
  hue: 217,
};

export const RADIUS_MIN = 0;
export const RADIUS_MAX = 24;
export const TEXT_SCALE_MIN = 90;
export const TEXT_SCALE_MAX = 125;

/** The bundled stacks only (Geist Sans/Mono, Orbitron); serif is a system stack. */
export const STYLE_FONTS: Array<{ value: StyleFont; label: string; stack: string }> = [
  {
    value: "sans",
    label: "Sans",
    stack: '"Geist Variable", ui-sans-serif, system-ui, sans-serif',
  },
  {
    value: "serif",
    label: "Serif",
    stack: 'Georgia, "Times New Roman", Times, serif',
  },
  {
    value: "mono",
    label: "Mono",
    stack: '"Geist Mono Variable", ui-monospace, SFMono-Regular, monospace',
  },
  {
    value: "display",
    label: "Display",
    stack: 'Orbitron, "Geist Variable", ui-sans-serif, sans-serif',
  },
];

const MONO_STACK = '"Geist Mono Variable", ui-monospace, SFMono-Regular, monospace';

export const BRAND_PRESETS: Array<{ id: string; label: string; hue: number }> = [
  { id: "blue", label: "Blue", hue: 217 },
  { id: "violet", label: "Violet", hue: 262 },
  { id: "green", label: "Green", hue: 152 },
  { id: "amber", label: "Amber", hue: 36 },
  { id: "rose", label: "Rose", hue: 340 },
];

/** The preset matching the current hue, or null for a custom hue. */
export function brandPresetId(style: PlaygroundStyle): string | null {
  return BRAND_PRESETS.find((preset) => preset.hue === style.hue)?.id ?? null;
}

export function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0;
  let g = 0;
  let b = 0;
  switch (Math.floor(h / 60) % 6) {
    case 0:
      r = c;
      g = x;
      break;
    case 1:
      r = x;
      g = c;
      break;
    case 2:
      g = c;
      b = x;
      break;
    case 3:
      g = x;
      b = c;
      break;
    case 4:
      r = x;
      b = c;
      break;
    default:
      r = c;
      b = x;
      break;
  }
  const channel = (v: number) => Math.round((v + m) * 255);
  return [channel(r), channel(g), channel(b)];
}

function srgbChannel(v: number): number {
  const c = v / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

export function relativeLuminance([r, g, b]: [number, number, number]): number {
  return 0.2126 * srgbChannel(r) + 0.7152 * srgbChannel(g) + 0.0722 * srgbChannel(b);
}

const INK_LUMINANCE = relativeLuminance([25, 25, 25]);
const AA_CONTRAST = 4.5;

function contrastOnWhite(rgb: [number, number, number]): number {
  return 1.05 / (relativeLuminance(rgb) + 0.05);
}

function contrastOnInk(rgb: [number, number, number]): number {
  return (relativeLuminance(rgb) + 0.05) / (INK_LUMINANCE + 0.05);
}

export type BrandPair = { brand: string; foreground: string };

/**
 * A brand/foreground pair at AA contrast (>= 4.5) for small text. Starts
 * at the base lightness with whichever of white/ink contrasts more; if
 * neither reaches 4.5 there, steps lightness down (white text) and up
 * (ink text) alternately until one does — every hue qualifies well
 * inside the search range.
 */
function brandPair(h: number, saturation: number, baseLightness: number): BrandPair {
  const at = (lightness: number, foreground: string): BrandPair => ({
    brand: `hsl(${h} ${Math.round(saturation * 100)}% ${lightness}%)`,
    foreground,
  });
  for (let step = 0; step <= 40; step += 2) {
    const down = Math.max(0, baseLightness - step);
    const downRgb = hslToRgb(h, saturation, down / 100);
    const downWhite = contrastOnWhite(downRgb);
    const downInk = contrastOnInk(downRgb);
    if (step === 0 && downInk > downWhite && downInk >= AA_CONTRAST) {
      return at(down, "#191919");
    }
    if (downWhite >= AA_CONTRAST) {
      return at(down, "#ffffff");
    }
    if (step > 0) {
      const up = Math.min(100, baseLightness + step);
      if (contrastOnInk(hslToRgb(h, saturation, up / 100)) >= AA_CONTRAST) {
        return at(up, "#191919");
      }
    }
  }
  // Unreachable in practice (mid-lightness always clears with ink or
  // white); keep the base pair with its better foreground as a floor.
  const baseRgb = hslToRgb(h, saturation, baseLightness / 100);
  return at(
    baseLightness,
    contrastOnInk(baseRgb) > contrastOnWhite(baseRgb) ? "#191919" : "#ffffff",
  );
}

/**
 * Brand colours for a hue in both themes. The site defaults sit near
 * hsl(217 80% 51%) in light and hsl(217 100% 63%) in dark; the formulas
 * below keep that relationship for every hue, adjusting lightness only
 * where needed to hold AA contrast for the foreground text.
 */
export function brandForHue(hue: number) {
  const h = ((Math.round(hue) % 360) + 360) % 360;
  return {
    light: brandPair(h, 0.84, 52),
    dark: brandPair(h, 0.92, 64),
  };
}

export function rgbToHex([r, g, b]: [number, number, number]): string {
  return `#${[r, g, b]
    .map((channel) =>
      Math.max(0, Math.min(255, Math.round(channel)))
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
}

export function hexToRgb(hex: string): [number, number, number] | null {
  const match = hex.trim().match(/^#([\da-f]{6})$/i);
  if (!match) {
    return null;
  }
  const value = Number.parseInt(match[1], 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

/** Uses the exact picked colour, with the more readable of ink or white on top. */
export function brandForColor(hex: string): BrandPair {
  const rgb = hexToRgb(hex) ?? [0, 0, 0];
  const normalized = rgbToHex(rgb);
  const foreground = contrastOnInk(rgb) >= contrastOnWhite(rgb) ? "#191919" : "#ffffff";
  return { brand: normalized, foreground };
}

/** Brand colors for the current style: an exact picker colour or the hue formula. */
export function brandForStyle(style: PlaygroundStyle) {
  if (style.brand) {
    const exact = brandForColor(style.brand);
    return { light: exact, dark: exact };
  }
  return brandForHue(style.hue);
}

/** Colour-input value for the current brand, even while it is hue-derived. */
export function brandHexForStyle(style: PlaygroundStyle): string {
  if (style.brand) {
    return brandForColor(style.brand).brand;
  }
  const hsl = brandForHue(style.hue).light.brand.match(/^hsl\((\d+) (\d+)% (\d+)%\)$/);
  if (!hsl) {
    return "#000000";
  }
  return rgbToHex(hslToRgb(Number(hsl[1]), Number(hsl[2]) / 100, Number(hsl[3]) / 100));
}

const rem = (px: number) => `${Number((px / 16).toFixed(4))}rem`;

/** Derived radii in px, following the site formulas plus 2xl (R + 8px). */
export function radiusScale(radius: number) {
  return {
    base: radius,
    sm: Math.max(0, radius - 4),
    md: Math.max(0, radius - 2),
    lg: radius,
    xl: radius + 4,
    x2l: radius + 8,
  };
}

/**
 * The `--pg-*` custom properties the stage scope consumes (see
 * `.pg-style-scope` in globals.css). Set inline on the demo wrapper;
 * the pre-paint bootstrap sets the same properties on <html>.
 */
export function styleVars(style: PlaygroundStyle) {
  const brand = brandForStyle(style);
  const font =
    STYLE_FONTS.find((option) => option.value === style.font) ?? STYLE_FONTS[0];
  return {
    "--pg-radius": rem(style.radius),
    "--pg-font": font.stack,
    "--pg-font-mono": MONO_STACK,
    "--pg-brand-light": brand.light.brand,
    "--pg-brand-dark": brand.dark.brand,
    "--pg-brand-fg-light": brand.light.foreground,
    "--pg-brand-fg-dark": brand.dark.foreground,
    "--pg-zoom": String(style.textScale / 100),
  };
}

/** The paste-into-globals.css token block reflecting the current style. */
export function themeTokensSnippet(style: PlaygroundStyle): string {
  const radii = radiusScale(style.radius);
  const brand = brandForStyle(style);
  const font =
    STYLE_FONTS.find((option) => option.value === style.font) ?? STYLE_FONTS[0];
  // One declaration per line: the block is read and pasted from the
  // narrow Usage panel, where packed lines clip off the right edge.
  const root = [
    `--radius: ${rem(radii.base)};`,
    `--radius-sm: ${rem(radii.sm)};`,
    `--radius-md: ${rem(radii.md)};`,
    `--radius-lg: ${rem(radii.lg)};`,
    `--radius-xl: ${rem(radii.xl)};`,
    `--radius-2xl: ${rem(radii.x2l)};`,
    `--font-sans: ${font.stack};`,
  ];
  if (style.font === "mono") {
    root.push(`--font-mono: ${MONO_STACK};`);
  }
  if (style.textScale !== 100) {
    root.push(`font-size: ${style.textScale}%;`);
  }
  root.push(
    `--brand: ${brand.light.brand};`,
    `--brand-foreground: ${brand.light.foreground};`,
  );
  return [
    ":root {",
    ...root.map((line) => `  ${line}`),
    "}",
    ".dark {",
    `  --brand: ${brand.dark.brand};`,
    `  --brand-foreground: ${brand.dark.foreground};`,
    "}",
  ].join("\n");
}

export function isDefaultStyle(style: PlaygroundStyle): boolean {
  return (
    style.radius === DEFAULT_STYLE.radius &&
    style.font === DEFAULT_STYLE.font &&
    style.textScale === DEFAULT_STYLE.textScale &&
    style.hue === DEFAULT_STYLE.hue &&
    style.brand === undefined
  );
}

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, Math.round(value)));

function finiteNumber(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

/** Stored style from localStorage JSON, validated field by field. */
export function parseStoredStyle(raw: string | null): PlaygroundStyle {
  if (!raw) {
    return { ...DEFAULT_STYLE };
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    const entries = new Map<string, unknown>(
      typeof parsed === "object" && parsed !== null ? Object.entries(parsed) : [],
    );
    const font = STYLE_FONTS.find((option) => option.value === entries.get("font"));
    const brandValue = entries.get("brand");
    const brandRgb = typeof brandValue === "string" ? hexToRgb(brandValue) : null;
    const result: PlaygroundStyle = {
      radius: clamp(
        finiteNumber(entries.get("radius"), DEFAULT_STYLE.radius),
        RADIUS_MIN,
        RADIUS_MAX,
      ),
      font: font?.value ?? DEFAULT_STYLE.font,
      textScale: clamp(
        finiteNumber(entries.get("textScale"), DEFAULT_STYLE.textScale),
        TEXT_SCALE_MIN,
        TEXT_SCALE_MAX,
      ),
      hue:
        ((Math.round(finiteNumber(entries.get("hue"), DEFAULT_STYLE.hue)) % 360) + 360) %
        360,
    };
    if (brandRgb) {
      result.brand = rgbToHex(brandRgb);
    }
    return result;
  } catch {
    return { ...DEFAULT_STYLE };
  }
}
