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
    key: "confirmLabel",
    label: "Confirm label",
    type: "text",
    default: "",
    group: "Content",
  },
  {
    key: "currency",
    label: "Currency",
    type: "segmented",
    options: ["USD", "EUR", "GBP", "JPY"],
    default: "USD",
    group: "Format",
    variants: ["Summary", "Done"],
  },
  {
    key: "itemCount",
    label: "Line items",
    type: "range",
    min: 1,
    max: 4,
    step: 1,
    default: 4,
    group: "Items",
  },
  {
    key: "editable",
    label: "Editable quantities",
    type: "boolean",
    default: true,
    group: "Items",
    variants: ["Summary", "Done"],
  },
  {
    key: "showFees",
    label: "Show fees",
    type: "boolean",
    default: true,
    group: "Items",
    variants: ["Summary", "Done"],
  },
  {
    key: "showWarning",
    label: "Show policy warning",
    type: "boolean",
    default: true,
    group: "Items",
    variants: ["Summary", "Done"],
  },
  {
    key: "status",
    label: "Status",
    type: "segmented",
    options: ["auto", "review", "confirming", "done"],
    default: "auto",
    group: "State",
    variants: ["Summary", "Done"],
    prop: {
      target: "ConfirmationCard",
      name: "status",
      kind: "enum",
      managedByDemo: true,
    },
  },
  {
    key: "loading",
    label: "Loading",
    type: "boolean",
    default: false,
    group: "State",
    variants: ["Summary", "Done"],
  },
];

export const usage = (values: PlaygroundValues, variant?: string) => {
  const title = text(values, "title") || "Book the Porto offsite";
  const confirmLabel = text(values, "confirmLabel") || "Book";
  const currency = text(values, "currency") || "USD";
  const count = typeof values.itemCount === "number" ? values.itemCount : 4;
  const statusVal = text(values, "status");
  const status =
    statusVal && statusVal !== "auto"
      ? statusVal
      : variant === "Done"
        ? "done"
        : "review";
  const loading = variant === "Skeleton" || values.loading === true;

  if (loading) {
    return `<ConfirmationCard
  data={null}
  loading
  skeleton={{ count: ${count} }}
  confirmLabel="${confirmLabel}"
/>`;
  }

  return `<ConfirmationCard
  data={{ title: ${JSON.stringify(title)}, items: items.slice(0, ${count})${values.showFees === false ? "" : ", fees"}${values.showWarning === false ? "" : ", warnings"} }}
  currency="${currency}"
  status="${status}"${jsxAttribute("confirmLabel", confirmLabel)}
  onConfirm={handleConfirm}
  onCancel={handleCancel}
/>`;
};
