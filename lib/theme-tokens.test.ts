import { readFileSync } from "node:fs";
import { describe, expect, test } from "vite-plus/test";
import { parseTokens, shippedTokens } from "./theme-tokens.ts";

describe("theme tokens", () => {
  test("light and dark themes ship the complete token set", () => {
    const css = readFileSync(new URL("../src/globals.css", import.meta.url), "utf8");
    const expected = [...shippedTokens].sort();

    expect(Object.keys(parseTokens(css, ":root")).sort()).toEqual(expected);
    expect(Object.keys(parseTokens(css, ".dark")).sort()).toEqual(expected);
  });

  test("parseTokens only returns shipped tokens and normalizes whitespace", () => {
    const css = `
:root {
  --surface: oklch(1   0    0);
  --brand: rgb(1 2 3);
  --background: white;
}
.dark {
  --surface: black;
  --brand: blue;
}
`;

    expect(parseTokens(css, ":root")).toEqual({
      surface: "oklch(1 0 0)",
      brand: "rgb(1 2 3)",
    });
  });
});
