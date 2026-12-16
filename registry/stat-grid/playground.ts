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
    key: "count",
    label: "Metric cards",
    type: "range",
    min: 1,
    max: 4,
    step: 1,
    default: 4,
    group: "Layout",
  },
  {
    key: "display",
    label: "Visuals",
    type: "segmented",
    options: ["auto", "goals", "sparklines", "both"],
    default: "auto",
    group: "Look",
    variants: ["KPIs", "Sparklines"],
  },
  {
    key: "showDeltas",
    label: "Show trend deltas",
    type: "boolean",
    default: true,
    group: "Look",
    variants: ["KPIs", "Sparklines"],
  },
  {
    key: "showHints",
    label: "Show hints",
    type: "boolean",
    default: true,
    group: "Look",
    variants: ["KPIs", "Sparklines"],
  },
  {
    key: "clickable",
    label: "Interactive cards",
    type: "boolean",
    default: false,
    description: "Adds click feedback and selection callback.",
    group: "State",
    variants: ["KPIs", "Sparklines"],
  },
  {
    key: "loading",
    label: "Loading skeleton",
    type: "boolean",
    default: false,
    group: "State",
    variants: ["KPIs", "Sparklines"],
  },
];

export const usage = (values: PlaygroundValues, variant?: string) => {
  const title = text(values, "title") || "October at a glance";
  const subtitle = text(values, "subtitle");
  const count = typeof values.count === "number" ? values.count : 4;
  const display = text(values, "display") || "auto";
  const sparklines =
    display === "sparklines" ||
    display === "both" ||
    (display === "auto" && variant === "Sparklines");
  const loading = variant === "Skeleton" || values.loading === true;
  const clickable = values.clickable === true;

  const props = [
    jsxAttribute("title", title),
    subtitle ? jsxAttribute("subtitle", subtitle) : "",
    sparklines ? " sparklines" : "",
    loading ? ` loading skeleton={{ count: ${count} }}` : "",
    clickable ? " onSelect={(stat) => console.log(stat)}" : "",
    loading ? " data={null}" : ` data={stats.slice(0, ${count})}`,
  ].join("");

  return `<StatGrid${props} />`;
};
