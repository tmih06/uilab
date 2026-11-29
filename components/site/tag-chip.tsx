import type { CSSProperties } from "react";

/** Stable 0–359 hue per string, so a given tag is always the same colour. */
function hue(value: string) {
  let result = 0;
  for (const char of value) {
    result = (result * 31 + char.charCodeAt(0)) % 360;
  }
  return result;
}

/** Sets the hue that the `.tag-chip` styles in globals.css are built from. */
export function tagHue(seed: string) {
  const style: CSSProperties & { "--h": number } = { "--h": hue(seed) };
  return style;
}
