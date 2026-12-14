// Shared by the registry build script and the installation docs, so the tokens a
// user installs are always the ones the site renders with. No path aliases here:
// the build script imports this file directly with Node.

/** Tokens shadcn projects already define (background, foreground, border, ...) are not shipped. */
export const shippedTokens = [
  "surface",
  "surface-inset",
  "surface-raised",
  "brand",
  "brand-foreground",
  "positive",
  "negative",
  "warning",
  "button",
  "button-hover",
  "button-foreground",
  "button-edge",
  "button-shadow",
  "button-secondary",
  "button-secondary-hover",
  "tint-faint",
  "tint-soft",
  "tint",
  "tint-strong",
  "surface-hover",
  "surface-focus",
  "negative-soft",
  "negative-soft-hover",
];

/** Easing utilities, the same in both themes: `ease-ui-out` and friends. */
export const themeEases = {
  "ease-ui-out": "cubic-bezier(0.23, 1, 0.32, 1)",
  "ease-ui-in-out": "cubic-bezier(0.77, 0, 0.175, 1)",
  "ease-drawer": "cubic-bezier(0.32, 0.72, 0, 1)",
};

/** The `@theme` entries that turn the tokens into utilities such as `bg-tint`. */
export const themeEntries = {
  ...Object.fromEntries(
    shippedTokens.flatMap((name) =>
      name.startsWith("button") ? [] : [[`color-${name}`, `var(--${name})`]],
    ),
  ),
  ...themeEases,
};

export function parseTokens(css: string, selector: ":root" | ".dark") {
  const pattern = new RegExp(
    `(?:^|\\n)${selector.replace(".", String.raw`\.`)} \\{([^}]*)\\}`,
  );
  const block = css.match(pattern)?.[1];
  if (!block) {
    throw new Error(`No ${selector} block in globals.css`);
  }
  const tokens: Record<string, string> = {};
  for (const [, name, value] of block.matchAll(/--([\w-]+):\s*([^;]+);/g)) {
    if (shippedTokens.includes(name)) {
      tokens[name] = value.trim().replaceAll(/\s+/g, " ");
    }
  }
  return tokens;
}

/** The CSS a user adds by hand when not using the CLI. */
export function tokensCss(css: string) {
  const block = (selector: ":root" | ".dark") =>
    `${selector} {\n${Object.entries(parseTokens(css, selector))
      .map(([name, value]) => `  --${name}: ${value};`)
      .join("\n")}\n}`;
  const theme = Object.entries(themeEntries)
    .map(([name, value]) => `  --${name}: ${value};`)
    .join("\n");
  return `${block(":root")}\n\n${block(".dark")}\n\n@theme inline {\n${theme}\n}`;
}
