import type { ComponentDocs, PropDef } from "@/lib/docs/types";
import { jsxAttribute } from "@/lib/playground";
import type {
  Control,
  PlaygroundModule,
  PlaygroundProps,
  PlaygroundPropValue,
  PlaygroundValues,
} from "@/lib/playground";
import type { PlaygroundPropPatch, PlaygroundRuntimeContext } from "./playground-runtime";

/** Stored in `PlaygroundValues` when a nullable prop is explicitly set to `null`. */
export const NULL_SENTINEL = "__pg_null__";

/** Prefix for JSON overrides stored in `PlaygroundValues`. */
export const JSON_PREFIX = "__pg_json__:";

const LOCALE_OPTIONS = [
  "auto",
  "en-US",
  "en-GB",
  "de-DE",
  "fr-FR",
  "ja-JP",
  "ar",
  "he-IL",
] as const;

const DATE_FORMATS = ["auto", "short", "iso", "numeric"] as const;
const MONTH_FORMATS = ["auto", "narrow", "short", "numeric"] as const;
const NUMBER_FORMATS = ["auto", "compact", "currency", "percent"] as const;

const IGNORED_PROPS = new Set(["classname", "labels", "plugins", "ref", "...rest"]);

function isPlaygroundPropValue(value: unknown): value is PlaygroundPropValue {
  return (
    value === null ||
    value === undefined ||
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean" ||
    typeof value === "symbol" ||
    typeof value === "function" ||
    typeof value === "object"
  );
}

function isPlainRecord(value: PlaygroundPropValue): value is PlaygroundProps {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isDateValue(value: PlaygroundPropValue): value is Date {
  return (
    typeof value === "object" &&
    value !== null &&
    Object.prototype.toString.call(value) === "[object Date]"
  );
}

const MAX_JSON_DEPTH = 8;
const MAX_JSON_ENTRIES = 100;

type JsonSnapshotValue =
  | string
  | number
  | boolean
  | null
  | Array<JsonSnapshotValue>
  | { [key: string]: JsonSnapshotValue };

/**
 * Converts demo data into bounded JSON. Registry demos often put Phosphor
 * components or React elements inside data arrays; walking those objects with
 * a plain `JSON.stringify` can traverse React internals and stall the page.
 */
function toJsonValue(
  value: unknown,
  depth: number,
  seen: WeakSet<object>,
): JsonSnapshotValue | undefined {
  if (value === null || typeof value === "string" || typeof value === "boolean") {
    return value;
  }
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : null;
  }
  if (typeof value === "bigint") {
    return Number(value);
  }
  if (typeof value !== "object" || value === undefined) {
    return undefined;
  }
  if (seen.has(value)) {
    return undefined;
  }
  // Live props already use the playground value shape; plain `object` narrowing
  // loses that recursive type.
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion
  if (isDateValue(value as PlaygroundPropValue)) {
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion
    return (value as Date).toISOString();
  }
  if (depth >= MAX_JSON_DEPTH) {
    return "[truncated]";
  }
  if (Array.isArray(value)) {
    seen.add(value);
    const out = value
      .slice(0, MAX_JSON_ENTRIES)
      .map((item) => toJsonValue(item, depth + 1, seen) ?? null);
    seen.delete(value);
    return out;
  }
  const prototype = Object.getPrototypeOf(value) as unknown;
  if ("$$typeof" in value || (prototype !== Object.prototype && prototype !== null)) {
    return "[object]";
  }
  seen.add(value);
  const out: Record<string, JsonSnapshotValue> = {};
  for (const [key, item] of Object.entries(value).slice(0, MAX_JSON_ENTRIES)) {
    const serialized = toJsonValue(item, depth + 1, seen);
    if (serialized !== undefined) {
      out[key] = serialized;
    }
  }
  seen.delete(value);
  return out;
}

function stringifyPlaygroundJson(raw: PlaygroundPropValue): string | undefined {
  try {
    return JSON.stringify(toJsonValue(raw, 0, new WeakSet()));
  } catch {
    return undefined;
  }
}

function stripQuotes(raw: string | undefined): string {
  if (!raw) {
    return "";
  }
  const trimmed = raw.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1);
  }
  return trimmed;
}

function humanizeName(name: string): string {
  return name
    .replaceAll(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replaceAll(".", " ")
    .replace(/^./, (ch) => ch.toUpperCase());
}

function fitsCompactSegmented(options: ReadonlyArray<string>): boolean {
  if (options.length < 2) {
    return false;
  }
  if (options.length <= 3 && options.every((item) => item.length <= 9)) {
    return true;
  }
  return options.length <= 4 && options.every((item) => item.length <= 7);
}

/** Finds the primary component name from `docs.usage`. */
export function primaryTargetForDocs(docs: ComponentDocs | undefined): string {
  if (!docs) {
    return "*";
  }
  const imported = new Set<string>();
  for (const match of docs.usage.matchAll(
    /import\s*\{([^}]*)\}\s*from\s*["']@\/components\/ui\/[a-z0-9-]+["']/g,
  )) {
    for (const part of match[1].split(",")) {
      const clean = part
        .replace(/^\s*type\s+/, "")
        .split(/\s+as\s+/)[0]
        ?.trim();
      if (clean && /^[A-Z]/.test(clean)) {
        imported.add(clean);
      }
    }
  }
  const tags = [...docs.usage.matchAll(/(?<![A-Za-z0-9_$])<([A-Z][A-Za-z0-9]*)\b/g)].map(
    (m) => m[1],
  );
  if (imported.size > 0) {
    const match = tags.find((tag) => imported.has(tag));
    if (match) {
      return match;
    }
    return [...imported][0];
  }
  return tags[0] ?? "*";
}

function parseLiteralUnion(rawType: string): Array<string> | null {
  const withoutNullish = rawType
    .replaceAll(/\b(?:undefined|null)\b/g, "")
    .replaceAll(/\|\s*\|/g, "|")
    .replaceAll(/^\s*\|\s*|\s*\|\s*$/g, "")
    .trim();
  if (!withoutNullish) {
    return null;
  }
  const literals: Array<string> = [];
  const remainder = withoutNullish
    .replaceAll(/"([^"]*)"|'([^']*)'/g, (_match, dq: string, sq: string) => {
      const value = dq ?? sq ?? "";
      if (!literals.includes(value)) {
        literals.push(value);
      }
      return "";
    })
    .replaceAll(/[|\s()]/g, "");
  return literals.length >= 2 && remainder === "" ? literals : null;
}

function parseInlineObject(
  cleanType: string,
): Array<{ key: string; type: string }> | null {
  const match = /^\{\s*([\s\S]+?)\s*\}$/.exec(cleanType);
  if (!match) {
    return null;
  }
  const body = match[1].trim();
  if (!body || body.includes("{") || body.includes("=>")) {
    return null;
  }
  const fields: Array<{ key: string; type: string }> = [];
  for (const part of body.split(/[;,]/)) {
    const trimmed = part.trim();
    if (!trimmed) {
      continue;
    }
    const field = /^([A-Za-z0-9_]+)\??:\s*(.+)$/.exec(trimmed);
    if (!field) {
      return null;
    }
    fields.push({ key: field[1], type: field[2].trim() });
  }
  return fields.length > 0 ? fields : null;
}

function expandPropDefs(props: ReadonlyArray<PropDef>): Array<PropDef> {
  const out: Array<PropDef> = [];
  for (const prop of props) {
    const nameParts = prop.name.split(" / ").map((p) => p.trim());
    const typeParts = prop.type.split(" / ").map((p) => p.trim());
    if (
      nameParts.length > 1 &&
      (typeParts.length === nameParts.length || typeParts.length === 1)
    ) {
      const prefix = nameParts[0].includes(".") ? `${nameParts[0].split(".")[0]}.` : "";
      const defaultParts = (prop.default ?? "").split(" / ").map((p) => p.trim());
      for (let i = 0; i < nameParts.length; i += 1) {
        const rawPart = nameParts[i];
        const fullName =
          i > 0 && prefix && !rawPart.includes(".") ? `${prefix}${rawPart}` : rawPart;
        out.push({
          ...prop,
          name: fullName,
          type: typeParts[i] ?? typeParts[0],
          default: defaultParts[i] ?? defaultParts[0] ?? prop.default,
        });
      }
      continue;
    }
    out.push(prop);
  }
  return out;
}

function groupForProp(
  propName: string,
  target: string,
  kind: NonNullable<Control["prop"]>["kind"],
): string {
  if (target !== "*") {
    return target;
  }
  if (
    kind === "data-preset" ||
    kind === "json" ||
    propName === "loading" ||
    propName === "skeleton"
  ) {
    return "Data";
  }
  if (kind === "format" || kind === "locale") {
    return "Format";
  }
  if (kind === "number" || kind === "date") {
    return "Parameters";
  }
  if (kind === "string") {
    return "Content";
  }
  if (kind === "boolean" || kind === "boolean-mixed") {
    return "Options";
  }
  return "Appearance";
}

function makeScalarControl(options: {
  key: string;
  label: string;
  target: string;
  propName: string;
  subKey?: string;
  rawType: string;
  rawDefault?: string;
  description?: string;
  group?: string;
}): Control | null {
  const { key, label, target, propName, subKey, rawType, rawDefault, description } =
    options;
  const nullable = /\|\s*null\b/.test(rawType);
  const cleanType = rawType
    .replaceAll(/\b(?:undefined|null)\b/g, "")
    .replaceAll(/\|\s*\|/g, "|")
    .replaceAll(/^\s*\|\s*|\s*\|\s*$/g, "")
    .trim();

  if (propName === "locale") {
    const group = options.group ?? groupForProp(propName, target, "locale");
    return {
      key,
      label,
      type: "select",
      options: [...LOCALE_OPTIONS],
      default: "auto",
      description,
      group,
      nullable,
      prop: { target, name: propName, subKey, kind: "locale", nullable, rawDefault },
    };
  }

  if (rawType.includes("=>")) {
    if (!propName.startsWith("format")) {
      return null;
    }
    const presets =
      propName === "formatDate"
        ? [...DATE_FORMATS]
        : propName === "formatMonth"
          ? [...MONTH_FORMATS]
          : [...NUMBER_FORMATS];
    return {
      key,
      label,
      type: "segmented",
      options: presets,
      default: "auto",
      description,
      group: options.group ?? groupForProp(propName, target, "format"),
      prop: { target, name: propName, subKey, kind: "format", rawDefault },
    };
  }

  if (rawType.includes("boolean") && rawType.includes('"mixed"')) {
    return {
      key,
      label,
      type: "segmented",
      options: nullable
        ? ["auto", "false", "true", "mixed", NULL_SENTINEL]
        : ["auto", "false", "true", "mixed"],
      default: "auto",
      description,
      group: options.group ?? groupForProp(propName, target, "boolean-mixed"),
      prop: {
        target,
        name: propName,
        subKey,
        kind: "boolean-mixed",
        nullable,
        rawDefault,
      },
    };
  }

  if (cleanType === "boolean") {
    return {
      key,
      label,
      type: "boolean",
      default: stripQuotes(rawDefault) === "true",
      description,
      group: options.group ?? groupForProp(propName, target, "boolean"),
      nullable,
      prop: { target, name: propName, subKey, kind: "boolean", nullable, rawDefault },
    };
  }

  const literals = parseLiteralUnion(rawType);
  if (literals) {
    const defLiteral = stripQuotes(rawDefault);
    const defaultValue = literals.includes(defLiteral) ? defLiteral : literals[0];
    return {
      key,
      label,
      type: fitsCompactSegmented(literals) ? "segmented" : "select",
      options: literals,
      default: defaultValue,
      description,
      group: options.group ?? groupForProp(propName, target, "enum"),
      nullable,
      prop: { target, name: propName, subKey, kind: "enum", nullable, rawDefault },
    };
  }

  if (cleanType === "number") {
    const nestedDefault =
      subKey && rawDefault
        ? new RegExp(`\\b${subKey}\\s*:\\s*(-?\\d+(?:\\.\\d+)?)`).exec(rawDefault)?.[1]
        : undefined;
    const parsed =
      rawDefault !== undefined
        ? Number(stripQuotes(nestedDefault ?? rawDefault))
        : Number.NaN;
    const defaultNum = Number.isFinite(parsed) ? parsed : 0;
    const step = Number.isInteger(defaultNum) ? 1 : 0.1;
    return {
      key,
      label,
      type: "number",
      default: defaultNum,
      min: defaultNum < 0 ? -10_000 : 0,
      max: Math.max(10_000, defaultNum * 10),
      step,
      description,
      group: options.group ?? groupForProp(propName, target, "number"),
      nullable,
      prop: { target, name: propName, subKey, kind: "number", nullable, rawDefault },
    };
  }

  if (
    cleanType === "string | Date" ||
    cleanType === "Date | string" ||
    cleanType === "Date"
  ) {
    const def = stripQuotes(rawDefault);
    const placeholder = def === "new Date()" || !def ? "YYYY-MM-DD" : def;
    return {
      key,
      label,
      type: "text",
      default: "",
      placeholder,
      description,
      group: options.group ?? groupForProp(propName, target, "date"),
      nullable,
      prop: { target, name: propName, subKey, kind: "date", nullable, rawDefault },
    };
  }

  if (
    cleanType === "string" ||
    cleanType === "ReactNode" ||
    cleanType === "React.ReactNode" ||
    cleanType === "string | ReactNode" ||
    cleanType === "ReactNode | string" ||
    cleanType === "string | number" ||
    cleanType === "ReactNode | true" ||
    cleanType === "true | ReactNode"
  ) {
    const def = stripQuotes(rawDefault);
    return {
      key,
      label,
      type: "text",
      default: "",
      placeholder: def || "Default",
      description,
      group: options.group ?? groupForProp(propName, target, "string"),
      nullable,
      prop: { target, name: propName, subKey, kind: "string", nullable, rawDefault },
    };
  }

  return null;
}

const CHANGE_CALLBACK_RE = /^on([A-Z][A-Za-z0-9]*)Change$/;
const CONTROLLED_PROP_ALIASES = new Map([
  ["confirmation-card", new Map([["onItemsChange", "items"]])],
  ["link-pills", new Map([["onValueChange", "activeKey"]])],
]);

function callbackStem(callback: string): string | null {
  const match = CHANGE_CALLBACK_RE.exec(callback);
  if (!match) {
    return null;
  }
  return match[1][0].toLowerCase() + match[1].slice(1);
}

/** Resolves the controlled prop paired with an `on<Prop>Change` callback. */
export function controlledPropForCallback(
  slug: string | undefined,
  callback: string,
  candidates: ReadonlyArray<string>,
): string | null {
  const aliased = slug ? CONTROLLED_PROP_ALIASES.get(slug)?.get(callback) : undefined;
  if (aliased) {
    return aliased;
  }
  const stem = callbackStem(callback);
  if (!stem) {
    return null;
  }
  if (candidates.includes(stem)) {
    return stem;
  }
  // Selection and highlight props commonly carry an Id/Ids/-ed suffix while
  // their callbacks use the shorter domain noun (`onSelectedChange`).
  const suffixes =
    stem === "selected"
      ? ["Id", "Ids"]
      : stem === "highlight"
        ? ["ed"]
        : stem === "version"
          ? ["Id"]
          : [];
  for (const suffix of suffixes) {
    const candidate = `${stem}${suffix}`;
    if (candidates.includes(candidate)) {
      return candidate;
    }
  }
  return null;
}

function controlledPropsByTarget(
  slug: string | undefined,
  props: ReadonlyArray<PropDef>,
): Map<string, Set<string>> {
  const namesByTarget = new Map<string, Array<string>>();
  for (const prop of props) {
    const rawName = prop.name.trim();
    const dot = rawName.indexOf(".");
    const target = dot > 0 ? rawName.slice(0, dot).trim() : "*";
    const propName = dot > 0 ? rawName.slice(dot + 1).trim() : rawName;
    const names = namesByTarget.get(target) ?? [];
    names.push(propName);
    namesByTarget.set(target, names);
  }

  const out = new Map<string, Set<string>>();
  for (const prop of props) {
    const rawName = prop.name.trim();
    const dot = rawName.indexOf(".");
    const target = dot > 0 ? rawName.slice(0, dot).trim() : "*";
    const propName = dot > 0 ? rawName.slice(dot + 1).trim() : rawName;
    if (!CHANGE_CALLBACK_RE.test(propName)) {
      continue;
    }
    const candidates = [
      ...(namesByTarget.get(target) ?? []),
      ...(target === "*" ? [] : (namesByTarget.get("*") ?? [])),
    ].filter((name) => !/^on[A-Z]/.test(name) && !name.startsWith("default"));
    const controlled = controlledPropForCallback(slug, propName, candidates);
    if (!controlled) {
      continue;
    }
    const set = out.get(target) ?? new Set<string>();
    set.add(controlled);
    out.set(target, set);
  }
  return out;
}

function isStatefulProp(
  stateful: Map<string, Set<string>>,
  target: string,
  propName: string,
): boolean {
  return Boolean(stateful.get(target)?.has(propName) || stateful.get("*")?.has(propName));
}

function makeJsonControl(options: {
  key: string;
  label: string;
  target: string;
  propName: string;
  rawType: string;
  rawDefault?: string;
  description?: string;
  nullable: boolean;
  isArray: boolean;
  subKey?: string;
  syncName?: string;
}): Control {
  const {
    key,
    label,
    target,
    propName,
    rawType,
    rawDefault,
    description,
    nullable,
    isArray,
    subKey,
    syncName,
  } = options;
  return {
    key,
    label,
    type: "text",
    default: "",
    multiline: true,
    placeholder: "JSON",
    description,
    group: groupForProp(propName, target, "json"),
    nullable,
    prop: {
      target,
      name: propName,
      subKey,
      syncName,
      kind: "json",
      nullable,
      isArray,
      rawDefault: rawDefault ?? rawType,
    },
  };
}

function propDefToControls(
  prop: PropDef,
  existingKeys: Set<string>,
  existingBindings: Set<string>,
  primaryTarget: string,
  stateful: Map<string, Set<string>>,
): Array<Control> {
  let rawName = prop.name.trim();
  if (rawName.includes(" / ")) {
    rawName = rawName.split(" / ")[0].trim();
  }
  const dot = rawName.indexOf(".");
  const target = dot > 0 ? rawName.slice(0, dot).trim() : "*";
  const propName = dot > 0 ? rawName.slice(dot + 1).trim() : rawName;
  const lower = propName.toLowerCase();

  if (
    !propName ||
    IGNORED_PROPS.has(lower) ||
    propName.startsWith("...") ||
    /^on[A-Z]/.test(propName)
  ) {
    return [];
  }

  // Skip overview/component-part rows rather than actual prop definitions.
  if (
    target === "*" &&
    /^[A-Z]/.test(propName) &&
    (prop.type.startsWith("<") || prop.type.startsWith("{"))
  ) {
    return [];
  }
  if (
    prop.type === "Icon" ||
    prop.type === "<section>" ||
    prop.type === "<div>" ||
    prop.type.includes("<input>") ||
    prop.type.includes("<button>")
  ) {
    return [];
  }
  if (propName === "children" && prop.type.includes("=>")) {
    return [];
  }

  const baseKey = target === "*" ? propName : `${target}.${propName}`;
  if (existingKeys.has(baseKey) || existingKeys.has(propName)) {
    return [];
  }
  if (target === "*" && primaryTarget !== "*") {
    // Same prop might already have a custom key without prefix.
    if (existingKeys.has(`${primaryTarget}.${propName}`)) {
      return [];
    }
  }
  if (
    existingBindings.has(`${target}:${propName}`) ||
    existingBindings.has(`*:${propName}`) ||
    (target === "*" && existingBindings.has(`${primaryTarget}:${propName}`))
  ) {
    return [];
  }

  const scalar = makeScalarControl({
    key: baseKey,
    label: humanizeName(propName),
    target,
    propName,
    rawType: prop.type,
    rawDefault: prop.default,
    description: prop.description,
  });
  if (scalar) {
    existingKeys.add(baseKey);
    return [scalar];
  }

  const nullable = /\|\s*null\b/.test(prop.type);
  const cleanType = prop.type
    .replaceAll(/\b(?:undefined|null)\b/g, "")
    .replaceAll(/\|\s*\|/g, "|")
    .replaceAll(/^\s*\|\s*|\s*\|\s*$/g, "")
    .trim();

  const objectFields = parseInlineObject(cleanType);
  if (objectFields) {
    const out: Array<Control> = [];
    for (const field of objectFields) {
      const subKey = `${baseKey}.${field.key}`;
      if (existingKeys.has(subKey)) {
        continue;
      }
      const sub = makeScalarControl({
        key: subKey,
        label: `${humanizeName(propName)} ${field.key}`,
        target,
        propName,
        subKey: field.key,
        rawType: field.type,
        rawDefault: prop.default,
        description: prop.description,
        group: target === "*" ? "Data" : target,
      });
      if (sub) {
        existingKeys.add(subKey);
        out.push(sub);
      } else if (
        isStatefulProp(stateful, target, field.key) &&
        !field.type.includes("=>")
      ) {
        existingKeys.add(subKey);
        out.push(
          makeJsonControl({
            key: subKey,
            label: `${humanizeName(propName)} ${field.key}`,
            target,
            propName,
            subKey: field.key,
            syncName: field.key,
            rawType: field.type,
            description: prop.description,
            nullable: /\|\s*null\b/.test(field.type),
            isArray: /\[\]|^Array</.test(field.type),
          }),
        );
      }
    }
    if (out.length > 0) {
      return out;
    }
  }

  const isArray = /\[\]|^Array</.test(cleanType);
  if (!prop.type.includes("=>") && isStatefulProp(stateful, target, propName)) {
    existingKeys.add(baseKey);
    return [
      makeJsonControl({
        key: baseKey,
        label: humanizeName(propName),
        target,
        propName,
        rawType: prop.type,
        rawDefault: prop.default,
        description: prop.description,
        nullable,
        isArray,
      }),
    ];
  }

  if (!prop.type.includes("=>") && (isArray || nullable)) {
    existingKeys.add(baseKey);
    const options = isArray
      ? nullable
        ? ["auto", "1 item", "empty", "null"]
        : ["auto", "1 item", "empty"]
      : ["auto", "null"];
    return [
      {
        key: baseKey,
        label: humanizeName(propName),
        type: options.length <= 2 ? "segmented" : "select",
        options,
        default: "auto",
        description: prop.description,
        group: groupForProp(propName, target, "data-preset"),
        prop: {
          target,
          name: propName,
          kind: "data-preset",
          nullable,
          isArray,
          rawDefault: prop.default,
        },
      },
    ];
  }

  return [];
}

/**
 * Combines explicit `registry/<slug>/playground.ts` controls with dynamically
 * derived controls from `docs.props` so every testable prop in Section 2 is
 * customizable in the right inspector across all components.
 */
export function resolvePlaygroundControls(
  docs: ComponentDocs | undefined,
  custom: PlaygroundModule | undefined,
  slug?: string,
): ReadonlyArray<Control> {
  const customControls = custom?.controls ?? [];
  if (!docs) {
    return customControls;
  }
  const primaryTarget = primaryTargetForDocs(docs);
  const expandedProps = expandPropDefs(docs.props);
  const stateful = controlledPropsByTarget(slug, expandedProps);
  const existingKeys = new Set(customControls.map((control) => control.key));
  const existingBindings = new Set(
    customControls
      .map((control) => control.prop)
      .filter((binding) => binding !== undefined)
      .map((binding) => `${binding.target}:${binding.name}`),
  );
  const extra: Array<Control> = [];

  for (const prop of expandedProps) {
    const derived = propDefToControls(
      prop,
      existingKeys,
      existingBindings,
      primaryTarget,
      stateful,
    );
    for (const control of derived) {
      // Preserve single-tab grouping when a component has custom controls that
      // share the Properties section without a custom tab explosion.
      extra.push(
        customControls.length > 0 && control.prop?.target === "*"
          ? { ...control, group: "More props" }
          : control,
      );
    }
  }

  return [...customControls, ...extra];
}

/** Converts a live prop value into a serializable `PlaygroundValues` entry. */
export function encodePropValue(
  raw: PlaygroundPropValue,
  control: Control,
): string | number | boolean | undefined {
  const binding = control.prop;
  if (!binding || raw === undefined) {
    return undefined;
  }
  if (raw === null && control.nullable) {
    return NULL_SENTINEL;
  }
  if (binding.kind === "json") {
    try {
      const encoded = stringifyPlaygroundJson(raw);
      return encoded === undefined ? undefined : `${JSON_PREFIX}${encoded}`;
    } catch {
      return undefined;
    }
  }
  switch (binding.kind) {
    case "boolean":
      return typeof raw === "boolean" ? raw : undefined;
    case "boolean-mixed":
      return raw === "mixed" || typeof raw === "boolean" ? String(raw) : undefined;
    case "enum":
      return typeof raw === "string" ? raw : undefined;
    case "number":
      return typeof raw === "number" && Number.isFinite(raw) ? raw : undefined;
    case "string":
      return typeof raw === "string" || typeof raw === "number" ? String(raw) : undefined;
    case "date":
      if (typeof raw === "string") {
        return raw;
      }
      if (isDateValue(raw) && !Number.isNaN(raw.getTime())) {
        return raw.toISOString().slice(0, 10);
      }
      return undefined;
    case "locale":
      return typeof raw === "string" ? raw : undefined;
    case "data-preset":
      if (raw === null && binding.nullable) {
        return "null";
      }
      return undefined;
    case "format":
      return undefined;
  }
}

/** Collects `on<Prop>Change` callback names declared in `docs.props` per target. */
export function collectSyncCallbacks(
  docs: ComponentDocs | undefined,
): Record<string, ReadonlyArray<string>> | undefined {
  if (!docs) {
    return undefined;
  }
  const byTarget = new Map<string, Set<string>>();
  for (const prop of expandPropDefs(docs.props)) {
    const rawName = prop.name.trim();
    const dot = rawName.indexOf(".");
    const target = dot > 0 ? rawName.slice(0, dot).trim() : "*";
    const propName = dot > 0 ? rawName.slice(dot + 1).trim() : rawName;
    if (!/^on[A-Z][A-Za-z0-9]*Change$/.test(propName)) {
      continue;
    }
    let set = byTarget.get(target);
    if (!set) {
      set = new Set();
      byTarget.set(target, set);
    }
    set.add(propName);
  }
  if (byTarget.size === 0) {
    return undefined;
  }
  const out: Record<string, ReadonlyArray<string>> = {};
  for (const [target, set] of byTarget) {
    out[target] = [...set];
  }
  return out;
}

/** Collects controlled prop bindings for `on<Prop>Change` callbacks per target. */
export function collectSyncBindings(
  slug: string | undefined,
  docs: ComponentDocs | undefined,
): Record<string, Record<string, string>> | undefined {
  if (!docs) {
    return undefined;
  }
  const props = expandPropDefs(docs.props);
  const namesByTarget = new Map<string, Array<string>>();
  for (const prop of props) {
    const rawName = prop.name.trim();
    const dot = rawName.indexOf(".");
    const target = dot > 0 ? rawName.slice(0, dot).trim() : "*";
    const propName = dot > 0 ? rawName.slice(dot + 1).trim() : rawName;
    namesByTarget.set(target, [...(namesByTarget.get(target) ?? []), propName]);
  }

  const byTarget: Record<string, Record<string, string>> = {};
  for (const prop of props) {
    const rawName = prop.name.trim();
    const dot = rawName.indexOf(".");
    const target = dot > 0 ? rawName.slice(0, dot).trim() : "*";
    const propName = dot > 0 ? rawName.slice(dot + 1).trim() : rawName;
    if (!CHANGE_CALLBACK_RE.test(propName)) {
      continue;
    }
    const candidates = [
      ...(namesByTarget.get(target) ?? []),
      ...(target === "*" ? [] : (namesByTarget.get("*") ?? [])),
    ].filter((name) => !CHANGE_CALLBACK_RE.test(name) && !name.startsWith("default"));
    const controlled = controlledPropForCallback(slug, propName, candidates);
    if (controlled) {
      (byTarget[target] ??= {})[propName] = controlled;
    }
  }
  return Object.keys(byTarget).length > 0 ? byTarget : undefined;
}

/** Extracts serializable prop values from a live component mount or update. */
export function extractSnapshotValues(
  target: string,
  rawProps: PlaygroundProps,
  controls: ReadonlyArray<Control>,
  primaryTarget: string,
  isMount = true,
): Partial<PlaygroundValues> {
  const patch: Partial<PlaygroundValues> = {};
  for (const control of controls) {
    const binding = control.prop;
    if (!binding) {
      continue;
    }
    const matchesTarget =
      binding.target === target ||
      (binding.target === "*" && (primaryTarget === target || primaryTarget === "*"));
    if (!matchesTarget) {
      continue;
    }
    let raw = rawProps[binding.name];
    if (raw === undefined && isMount && !binding.subKey && binding.name.length > 0) {
      const defaultKey = `default${binding.name[0].toUpperCase()}${binding.name.slice(1)}`;
      raw = rawProps[defaultKey];
    }
    if (raw === undefined) {
      continue;
    }
    if (binding.subKey) {
      if (isPlainRecord(raw)) {
        const encoded = encodePropValue(raw[binding.subKey], control);
        if (encoded !== undefined) {
          patch[control.key] = encoded;
        }
      }
      continue;
    }
    const encoded = encodePropValue(raw, control);
    if (encoded !== undefined && !(isMount && binding.kind === "data-preset")) {
      patch[control.key] = encoded;
    }
  }
  return patch;
}

/** Converts touched dynamic controls into runtime prop override descriptors. */
export function buildPlaygroundOverrides(
  slug: string,
  docs: ComponentDocs | undefined,
  controls: ReadonlyArray<Control>,
  values: PlaygroundValues,
  touched: ReadonlySet<string>,
): PlaygroundRuntimeContext | undefined {
  const byTarget: Record<string, Record<string, PlaygroundPropPatch>> = {};
  const objectPatches: Record<string, Record<string, PlaygroundProps>> = {};

  for (const control of controls) {
    const binding = control.prop;
    if (!binding || !touched.has(control.key)) {
      continue;
    }
    const rawVal = values[control.key];
    if (rawVal === undefined || binding.managedByDemo) {
      continue;
    }
    const targetBucket = (byTarget[binding.target] ??= {});

    if (rawVal === NULL_SENTINEL) {
      targetBucket[binding.name] = { __pg: "value", value: null };
      continue;
    }

    if (typeof rawVal === "string" && rawVal.startsWith(JSON_PREFIX)) {
      try {
        const parsed: unknown = JSON.parse(rawVal.slice(JSON_PREFIX.length));
        if (isPlaygroundPropValue(parsed)) {
          if (binding.subKey) {
            const targetObjs = (objectPatches[binding.target] ??= {});
            const obj = (targetObjs[binding.name] ??= {});
            obj[binding.subKey] = parsed;
          } else {
            targetBucket[binding.name] = { __pg: "json", value: parsed };
          }
        }
      } catch {
        // Keep previous live data while JSON draft is incomplete.
      }
      continue;
    }

    if (binding.subKey) {
      const targetObjs = (objectPatches[binding.target] ??= {});
      const obj = (targetObjs[binding.name] ??= {});
      obj[binding.subKey] = rawVal;
      continue;
    }

    switch (binding.kind) {
      case "boolean":
        if (typeof rawVal === "boolean") {
          targetBucket[binding.name] = { __pg: "value", value: rawVal };
        }
        break;
      case "boolean-mixed":
        if (rawVal === "true" || rawVal === "false") {
          targetBucket[binding.name] = { __pg: "value", value: rawVal === "true" };
        } else if (rawVal === "mixed") {
          targetBucket[binding.name] = { __pg: "value", value: "mixed" };
        }
        break;
      case "enum":
        if (typeof rawVal === "string") {
          targetBucket[binding.name] = { __pg: "value", value: rawVal };
        }
        break;
      case "number":
        if (typeof rawVal === "number" && Number.isFinite(rawVal)) {
          targetBucket[binding.name] = { __pg: "value", value: rawVal };
        }
        break;
      case "string":
        if (typeof rawVal === "string" && rawVal !== "") {
          targetBucket[binding.name] = { __pg: "value", value: rawVal };
        }
        break;
      case "date":
        if (typeof rawVal === "string" && rawVal.trim() !== "") {
          targetBucket[binding.name] = { __pg: "date", value: rawVal };
        }
        break;
      case "locale":
        if (typeof rawVal === "string" && rawVal !== "auto") {
          targetBucket[binding.name] = { __pg: "value", value: rawVal };
        }
        break;
      case "format":
        if (typeof rawVal === "string" && rawVal !== "auto") {
          targetBucket[binding.name] = {
            __pg: "format",
            propName: binding.name,
            preset: rawVal,
          };
        }
        break;
      case "data-preset":
        if (rawVal === "1 item" || rawVal === "empty" || rawVal === "null") {
          targetBucket[binding.name] = { __pg: "data-preset", preset: rawVal };
        }
        break;
      case "json":
        break;
    }
  }

  for (const [target, props] of Object.entries(objectPatches)) {
    const targetBucket = (byTarget[target] ??= {});
    for (const [propName, patch] of Object.entries(props)) {
      targetBucket[propName] = { __pg: "object-merge", patch };
    }
  }

  const primaryTarget = primaryTargetForDocs(docs);
  return {
    slug,
    primaryTarget,
    byTarget,
    syncCallbacks: collectSyncCallbacks(docs),
    syncBindings: collectSyncBindings(slug, docs),
  };
}

export type PlaygroundUsage = { code: string; hasEdits: boolean };

/** Builds a clean live JSX snippet for dynamically edited component props. */
export function buildUniversalUsage(
  docs: ComponentDocs | undefined,
  controls: ReadonlyArray<Control>,
  values: PlaygroundValues,
  touched: ReadonlySet<string>,
): PlaygroundUsage {
  const primary = primaryTargetForDocs(docs);
  const tag = primary === "*" ? "Component" : primary;
  const attrs: Array<string> = [];
  const objAttrs: Record<string, PlaygroundProps> = {};

  for (const control of controls) {
    const binding = control.prop;
    if (!binding || !touched.has(control.key) || binding.target !== "*") {
      continue;
    }
    const raw = values[control.key];
    if (raw === undefined) {
      continue;
    }
    if (raw === NULL_SENTINEL) {
      attrs.push(`  ${binding.name}={null}`);
      continue;
    }
    if (typeof raw === "string" && raw.startsWith(JSON_PREFIX)) {
      if (binding.subKey) {
        try {
          const parsed: unknown = JSON.parse(raw.slice(JSON_PREFIX.length));
          if (isPlaygroundPropValue(parsed)) {
            const obj = (objAttrs[binding.name] ??= {});
            obj[binding.subKey] = parsed;
          }
        } catch {
          // Incomplete JSON drafts stay out of the generated snippet.
        }
      } else {
        attrs.push(`  ${binding.name}={${raw.slice(JSON_PREFIX.length)}}`);
      }
      continue;
    }
    if (binding.subKey) {
      const obj = (objAttrs[binding.name] ??= {});
      obj[binding.subKey] = raw;
      continue;
    }
    if (typeof raw === "boolean") {
      attrs.push(`  ${binding.name}={${String(raw)}}`);
    } else if (typeof raw === "number") {
      attrs.push(`  ${binding.name}={${String(raw)}}`);
    } else if (typeof raw === "string") {
      if (binding.kind === "data-preset") {
        if (raw === "null") {
          attrs.push(`  ${binding.name}={null}`);
        } else if (raw === "empty") {
          attrs.push(`  ${binding.name}={[]}`);
        } else if (raw === "1 item") {
          attrs.push(`  ${binding.name}={items.slice(0, 1)}`);
        }
      } else if (raw !== "auto" && raw !== "") {
        attrs.push(` ${jsxAttribute(binding.name, raw)}`);
      }
    }
  }

  for (const [propName, obj] of Object.entries(objAttrs)) {
    attrs.push(`  ${propName}={${JSON.stringify(obj)}}`);
  }

  if (attrs.length === 0) {
    return { code: docs?.usage ?? "", hasEdits: false };
  }
  return {
    code: `<${tag}\n${attrs.join("\n")}\n/>`,
    hasEdits: true,
  };
}
