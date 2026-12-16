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

export type PropBindingKind =
  | "boolean"
  | "boolean-mixed"
  | "enum"
  | "number"
  | "string"
  | "date"
  | "locale"
  | "format"
  | "data-preset"
  | "json";

export type PropBinding = {
  /** Exported component name (`"*"` for primary export, or subcomponent name). */
  target: string;
  /** React prop name on the target component. */
  name: string;
  /** Nested object key for inline `{ key?: ... }` props (e.g. `skeleton.count`). */
  subKey?: string;
  /** Callback value name when the controlled state is nested inside another prop. */
  syncName?: string;
  kind: PropBindingKind;
  /** Whether `null` is a valid type option (`| null`). */
  nullable?: boolean;
  /** Whether the prop accepts an array (`[]`). */
  isArray?: boolean;
  /** Default display string from `docs.ts`. */
  rawDefault?: string;
  /** The demo already maps this control onto the prop, so no runtime override is needed. */
  managedByDemo?: boolean;
};

/** A live value passed through the playground runtime to or from a component. */
export type PlaygroundPropValue =
  | string
  | number
  | boolean
  | null
  | undefined
  | symbol
  | Date
  | ReadonlyArray<PlaygroundPropValue>
  | PlaygroundProps
  | PlaygroundCallback
  | PlaygroundFormatter;

export type PlaygroundProps = { [key: string]: PlaygroundPropValue };

export type PlaygroundCallback = (
  value: PlaygroundPropValue,
  ...rest: ReadonlyArray<PlaygroundPropValue>
) => PlaygroundPropValue;

export type PlaygroundFormatter = ((date: Date) => string) | ((value: number) => string);

type ControlBase = {
  key: string;
  label: string;
  /**
   * The panel tab this control lives on. Omitted means the shared
   * "Component" tab. Give a component with many controls several groups
   * (such as "Content", "Style" and "State") so each tab fits without
   * scrolling. "Theme", "Preview" and "Usage" are reserved for the panel's
   * own environment tabs; a control grouped there falls back to "Component".
   */
  group?: string;
  description?: string;
  /**
   * The preview variants this control applies to. Omitted means every
   * variant; otherwise the panel hides the control (and snippet builders
   * leave it out) in the variants it does not apply to.
   */
  variants?: ReadonlyArray<string>;
  /** Allows switching this prop directly to `null` in the inspector. */
  nullable?: boolean;
  /** Set on dynamically derived `docs.ts` controls so runtime overrides apply universally. */
  prop?: PropBinding;
};

export type Control =
  | (ControlBase & {
      type: "select" | "segmented";
      options: ReadonlyArray<string>;
      default: string;
    })
  | (ControlBase & { type: "boolean"; default: boolean })
  | (ControlBase & {
      type: "text";
      default: string;
      multiline?: boolean;
      placeholder?: string;
    })
  | (ControlBase & {
      type: "number";
      default: number;
      min: number;
      max: number;
      step?: number;
    })
  | (ControlBase & {
      type: "range";
      default: number;
      min: number;
      max: number;
      step?: number;
    });

export type PlaygroundValues = Record<string, string | number | boolean>;

/** What a `registry/<slug>/playground.ts` exports. */
export type PlaygroundModule = {
  controls: ReadonlyArray<Control>;
  /**
   * Builds the copyable usage snippet from the live values and the current
   * preview variant (omitted when there is no variant context, in which case
   * builders fall back to their default variant).
   */
  usage?: (values: PlaygroundValues, variant?: string) => string;
};

/** Whether a control applies to a variant; no variant list means it always does. */
export function controlApplies(control: Control, variant?: string): boolean {
  return !control.variants || variant === undefined || control.variants.includes(variant);
}

/** The controls to show for a variant. */
export function visibleControls(
  controls: ReadonlyArray<Control>,
  variant?: string,
): ReadonlyArray<Control> {
  return controls.filter((control) => controlApplies(control, variant));
}

/** The tab a control belongs to when it declares no `group`. */
export const DEFAULT_GROUP = "Component";

/** Tab ids reserved for the panel's environment tabs. */
export const PREVIEW_TAB_ID = "preview";
export const USAGE_TAB_ID = "usage";
export const THEME_TAB_ID = "theme";
export const SIZE_TAB_ID = "size";

/** The group name a control belongs to. */
export function controlGroupName(control: Control): string {
  const name = control.group?.trim();
  return name ? name : DEFAULT_GROUP;
}

/** Slug form of a group name, used as the tab value (and the stored choice). */
export function tabIdForGroup(name: string): string {
  const id = name
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/g, "-")
    .replaceAll(/^-+|-+$/g, "");
  return id === "" ? "component" : id;
}

export type ControlTab = {
  id: string;
  label: string;
  controls: ReadonlyArray<Control>;
};

/**
 * Controls grouped into panel tabs, in first-appearance order. A group
 * slugging to a reserved environment tab ("Preview" / "Usage") falls back
 * to the default tab instead of colliding with it.
 */
export function controlTabs(controls: ReadonlyArray<Control>): ReadonlyArray<ControlTab> {
  const tabs: Array<{ id: string; label: string; controls: Array<Control> }> = [];
  for (const control of controls) {
    let label = controlGroupName(control);
    let id = tabIdForGroup(label);
    if (
      id === PREVIEW_TAB_ID ||
      id === USAGE_TAB_ID ||
      id === THEME_TAB_ID ||
      id === SIZE_TAB_ID
    ) {
      label = DEFAULT_GROUP;
      id = tabIdForGroup(label);
    }
    const tab = tabs.find((candidate) => candidate.id === id);
    if (tab) {
      tab.controls.push(control);
    } else {
      tabs.push({ id, label, controls: [control] });
    }
  }
  return tabs;
}

/** Phone sheet snap heights for the controls panel (below lg). */
export type SheetSnap = "peek" | "half" | "tall";

/**
 * The stored sheet snap. New writes store the snap directly; the legacy
 * open/closed panel preference still reads back (open = half,
 * closed = peek), and anything unknown falls back to half.
 */
export function parseStoredSnap(raw: string | null | undefined): SheetSnap {
  return raw === "tall" ? "tall" : raw === "peek" || raw === "closed" ? "peek" : "half";
}

/** The requested tab when it exists here, else the first tab. */
export function resolveTabId(
  requested: string | null | undefined,
  ids: ReadonlyArray<string>,
): string {
  return requested && ids.includes(requested) ? requested : ids[0];
}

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

/** Characters that cannot sit raw in a JSX attribute string or child text. */
const needsJsxExpression = /[<>{}&\n\r]/;

const isPlainAttribute = (value: string) =>
  !value.includes('"') && !needsJsxExpression.test(value);

const isPlainChild = (value: string) =>
  !needsJsxExpression.test(value) && value.trim() === value && value !== "";

/**
 * A JSX attribute for a user-typed value, leading space included: plain
 * values stay `name="value"`, values with quotes, tags, braces or newlines
 * become `name={"value"}` (JSON escaping) so the snippet stays valid.
 */
export function jsxAttribute(name: string, value: string): string {
  return isPlainAttribute(value)
    ? ` ${name}="${value}"`
    : ` ${name}={${JSON.stringify(value)}}`;
}

/**
 * JSX child text for a user-typed value: plain text stays bare, anything
 * with markup characters, braces, newlines or edge spaces becomes an
 * expression container so it renders (and copies) exactly as typed.
 */
export function jsxChild(value: string): string {
  return isPlainChild(value) ? value : `{${JSON.stringify(value)}}`;
}

/**
 * A truthful fallback snippet when a component gives no `usage` builder:
 * the values that differ from their defaults, as an object to spread.
 */
export function fallbackSnippet(
  controls: ReadonlyArray<Control>,
  values: PlaygroundValues,
  variant?: string,
): string {
  const changed = controls.filter(
    (control) =>
      controlApplies(control, variant) && values[control.key] !== control.default,
  );
  if (changed.length === 0) {
    return "// Playground defaults — change a control to see its value here.";
  }
  const lines = changed.map(
    (control) => `  ${control.key}: ${JSON.stringify(values[control.key])},`,
  );
  return `// Playground values\nconst playground = {\n${lines.join("\n")}\n};`;
}
