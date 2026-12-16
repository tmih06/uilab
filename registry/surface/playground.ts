import type { Control, PlaygroundValues } from "@/lib/playground";
import { jsxAttribute } from "@/lib/playground";

const text = (values: PlaygroundValues, key: string) => {
  const value = values[key];
  return typeof value === "string" ? value : "";
};

export const controls: ReadonlyArray<Control> = [
  {
    key: "title",
    label: "Title",
    type: "text",
    default: "",
    description: "Empty keeps the demo title.",
    group: "Content",
  },
  {
    key: "subtitle",
    label: "Subtitle",
    type: "text",
    default: "",
    group: "Content",
  },
  {
    key: "icon",
    label: "Header icon",
    type: "select",
    options: ["none", "brain", "shield", "gauge"],
    default: "brain",
    group: "Content",
  },
  {
    key: "asideBadge",
    label: "Header aside",
    type: "segmented",
    options: ["none", "status", "count"],
    default: "none",
    group: "Content",
    variants: ["Layers"],
  },
  {
    key: "panelCount",
    label: "Stacked panels",
    type: "range",
    min: 1,
    max: 3,
    step: 1,
    default: 1,
    group: "Layout",
    variants: ["Layers"],
  },
  {
    key: "showInset",
    label: "Show the inset",
    type: "boolean",
    default: true,
    description: "In the Layers variant.",
    group: "State",
    variants: ["Layers"],
  },
  {
    key: "showFooter",
    label: "Show the footer",
    type: "boolean",
    default: true,
    description: "In the Layers variant.",
    group: "State",
    variants: ["Layers"],
  },
];

const iconName = (key: string) =>
  key === "brain"
    ? "Brain"
    : key === "shield"
      ? "ShieldCheck"
      : key === "gauge"
        ? "Gauge"
        : "";

export const usage = (values: PlaygroundValues, variant?: string) => {
  const headers = variant === "Headers";
  const title = text(values, "title") || (headers ? "Permission requests" : "Shell");
  const subtitle = text(values, "subtitle");
  const icon = iconName(text(values, "icon") || (headers ? "shield" : "brain"));
  const iconProp = icon ? ` icon={${icon}}` : "";
  if (headers) {
    return `<Shell>
  <ShellHeader${iconProp}${jsxAttribute("title", title)}${subtitle ? jsxAttribute("subtitle", subtitle) : ""} />
  <Panel className="h-14" />
</Shell>`;
  }
  const resolvedSubtitle = subtitle || "Headers and footers sit in its padding";
  const asideBadge = text(values, "asideBadge");
  const asideProp =
    asideBadge === "status"
      ? ' aside={<StatusPill tone="positive" size="sm">Healthy</StatusPill>}'
      : asideBadge === "count"
        ? " aside={<span>4 waiting</span>}"
        : "";
  const panelCount = typeof values.panelCount === "number" ? values.panelCount : 1;
  const inset = values.showInset === false ? "" : "\n    <Inset>…</Inset>\n  ";
  const extraPanels = Array.from(
    { length: Math.max(0, panelCount - 1) },
    () => "\n  <Panel>…</Panel>",
  ).join("");
  const footer = values.showFooter === false ? "" : "\n  <p>Footer text</p>";
  return `<Shell>\n  <ShellHeader${iconProp}${jsxAttribute("title", title)}${jsxAttribute("subtitle", resolvedSubtitle)}${asideProp} />\n  <Panel>${inset || "…"}</Panel>${extraPanels}${footer}\n</Shell>`;
};
