import type { Control, PlaygroundValues } from "@/lib/playground";
import { jsxAttribute, jsxChild } from "@/lib/playground";

const text = (values: PlaygroundValues, key: string) => {
  const value = values[key];
  return typeof value === "string" ? value : "";
};

export const controls: ReadonlyArray<Control> = [
  {
    key: "label",
    label: "Label",
    type: "text",
    default: "",
    description: "Empty keeps the demo label.",
    group: "Content",
  },
  {
    key: "icon",
    label: "Icon",
    type: "select",
    options: ["none", "check", "send", "trash", "x"],
    default: "none",
    group: "Content",
  },
  {
    key: "variant",
    label: "Button variant",
    type: "select",
    options: ["primary", "secondary", "quiet", "danger", "raised"],
    default: "primary",
    group: "Look",
  },
  {
    key: "size",
    label: "Size",
    type: "segmented",
    options: ["xs", "sm", "md"],
    default: "sm",
    group: "Look",
  },
  {
    key: "iconWeight",
    label: "Icon weight",
    type: "segmented",
    options: ["fill", "bold"],
    default: "fill",
    group: "Look",
  },
  {
    key: "fullWidth",
    label: "Full width",
    type: "boolean",
    default: false,
    group: "Look",
  },
  {
    key: "loading",
    label: "Loading",
    type: "boolean",
    default: false,
    group: "State",
  },
  {
    key: "disabled",
    label: "Disabled",
    type: "boolean",
    default: false,
    group: "State",
  },
  {
    key: "showGallery",
    label: "Show reference gallery",
    type: "boolean",
    default: true,
    description: "Hide to isolate the specimen on the canvas.",
    group: "Layout",
  },
];

const iconName = (key: string) =>
  key === "check"
    ? "Check"
    : key === "send"
      ? "PaperPlaneTilt"
      : key === "trash"
        ? "Trash"
        : key === "x"
          ? "X"
          : "";

export const usage = (values: PlaygroundValues) => {
  const variant = text(values, "variant") || "primary";
  const size = text(values, "size") || "sm";
  const label = text(values, "label") || "Approve";
  const icon = iconName(text(values, "icon"));
  const iconWeight = text(values, "iconWeight") === "bold" ? ' iconWeight="bold"' : "";
  const iconProp = icon ? ` icon={${icon}}${iconWeight}` : "";
  const fullWidth = values.fullWidth === true ? ' className="w-full"' : "";
  const loading = values.loading === true ? " loading" : "";
  const disabled = values.disabled === true ? " disabled" : "";
  return `<Button${jsxAttribute("variant", variant)}${jsxAttribute("size", size)}${iconProp}${loading}${disabled}${fullWidth}>
  ${jsxChild(label)}
</Button>`;
};
