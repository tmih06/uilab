/**
 * The playground's data shape. A component opts in with an optional
 * `registry/<slug>/playground.ts` exporting `controls`; the detail page
 * renders each control with a registry primitive, holds the values, and
 * passes them to the demo as `playground`. The demo maps them onto the real
 * component's props. Without a `playground.ts` the page still shows the
 * universal preview controls, so every component works from day one.
 *
 * `playground.ts` is site-only, like `demo.tsx` and `docs.ts`: the registry
 * build ships only `<slug>.tsx`, so these files never reach an install.
 */

export type Control = {
  key: string;
  label: string;
  group?: string;
  description?: string;
} & (
  | { type: "select" | "segmented"; options: ReadonlyArray<string>; default: string }
  | { type: "boolean"; default: boolean }
  | { type: "text"; default: string; multiline?: boolean }
  | { type: "number" | "range"; default: number; min: number; max: number; step?: number }
);

export type PlaygroundValues = Record<string, string | number | boolean>;

/** What a `registry/<slug>/playground.ts` exports. */
export type PlaygroundModule = {
  controls: ReadonlyArray<Control>;
  /** Builds the copyable usage snippet from the live values. */
  usage?: (values: PlaygroundValues) => string;
};

/** The starting values for a set of controls. */
export function playgroundDefaults(controls: ReadonlyArray<Control>): PlaygroundValues {
  return Object.fromEntries(controls.map((control) => [control.key, control.default]));
}

/** A text value, or the fallback when the playground did not set one. */
export function pgText(
  values: PlaygroundValues | undefined,
  key: string,
  fallback: string,
): string {
  const value = values?.[key];
  return typeof value === "string" ? value : fallback;
}

/** A boolean value, or the fallback when the playground did not set one. */
export function pgBoolean(
  values: PlaygroundValues | undefined,
  key: string,
  fallback: boolean,
): boolean {
  const value = values?.[key];
  return typeof value === "boolean" ? value : fallback;
}

/** A number value, or the fallback when the playground did not set one. */
export function pgNumber(
  values: PlaygroundValues | undefined,
  key: string,
  fallback: number,
): number {
  const value = values?.[key];
  return typeof value === "number" ? value : fallback;
}

/** Capitalises the first letter, for turning a value into its option label. */
export const capitalise = (value: string) =>
  value.charAt(0).toUpperCase() + value.slice(1);

/**
 * A truthful fallback snippet when a component gives no `usage` builder:
 * the values that differ from their defaults, as an object to spread.
 */
export function fallbackSnippet(
  controls: ReadonlyArray<Control>,
  values: PlaygroundValues,
): string {
  const changed = controls.filter((control) => values[control.key] !== control.default);
  if (changed.length === 0) {
    return "// Playground defaults — change a control to see its value here.";
  }
  const lines = changed.map(
    (control) => `  ${control.key}: ${JSON.stringify(values[control.key])},`,
  );
  return `// Playground values\nconst playground = {\n${lines.join("\n")}\n};`;
}
