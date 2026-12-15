import type { Control, PlaygroundValues } from "@/lib/playground";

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
  },
  { key: "subtitle", label: "Subtitle", type: "text", default: "" },
  {
    key: "icon",
    label: "Header icon",
    type: "select",
    options: ["none", "brain", "shield", "gauge"],
    default: "brain",
  },
  {
    key: "showInset",
    label: "Show the inset",
    type: "boolean",
    default: true,
    description: "In the Layers variant.",
  },
  {
    key: "showFooter",
    label: "Show the footer",
    type: "boolean",
    default: true,
    description: "In the Layers variant.",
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

export const usage = (values: PlaygroundValues) => {
  const title = text(values, "title") || "Shell";
  const subtitle = text(values, "subtitle");
  const icon = iconName(text(values, "icon"));
  const iconProp = icon ? ` icon={${icon}}` : "";
  const inset = values.showInset === false ? "" : "\n  <Inset>…</Inset>";
  const footer = values.showFooter === false ? "" : "\n  <p>Footer text</p>";
  return `<Shell>\n  <ShellHeader${iconProp} title="${title}"${subtitle ? ` subtitle="${subtitle}"` : ""} />\n  <Panel>…</Panel>${inset}${footer}\n</Shell>`;
};
