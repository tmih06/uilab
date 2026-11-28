import type { ComponentDocs } from "@/lib/docs/types";

export const docs: ComponentDocs = {
  usage: `import { DivergingBars } from "@/components/ui/diverging-bars";

// A security agent's month: alerts by source, escalations hanging below.
export function TriageVolume({ report }: { report: TriageReport }) {
  return (
    <DivergingBars
      title="Alerts by source"
      subtitle="Security agent · last 30 days"
      labels={report.days.map((d) => d.label)}
      series={report.sources.map((s) => ({
        id: s.id,
        label: s.name,
        values: report.days.map((d) => d.bySource[s.id] ?? 0),
      }))}
      below={{
        id: "escalated",
        label: "Escalated",
        values: report.days.map((d) => d.escalated),
      }}
      headline={{
        value: report.total.toLocaleString("en-US"),
        caption: "alerts triaged in 30 days",
      }}
      aside={\`\${report.autoClosedPct}% closed without a human\`}
      onSelect={(i) => openDay(report.days[i].date)}
    />
  );
}

// Pass null while the series request is in flight; keep stale data and set
// loading when refetching.
export function AlertState({ query }: { query: AlertsQuery }) {
  return (
    <DivergingBars
      title="Alerts by severity"
      labels={query.data?.labels ?? null}
      series={query.data?.series ?? null}
      below={query.data?.below ?? null}
      loading={query.isRefetching}
      skeleton={{ count: 30, series: 7, below: true }}
    />
  );
}`,
  props: [
    {
      name: "labels",
      type: "string[] | null",
      required: true,
      description:
        "One label per column, e.g. a date. Every few are drawn under the chart.",
    },
    {
      name: "series",
      type: "DivergingSeries[] | null",
      required: true,
      description:
        "Stacked upward as separate segments, first series at the bottom. Colors default to the palette by position.",
    },
    {
      name: "below",
      type: "DivergingSeries | null",
      description:
        "One series that hangs below the zero line on its own smaller scale. Defaults to the negative color.",
    },
    {
      name: "loading",
      type: "boolean",
      default: "false",
      description:
        "Force the fixed-footprint skeleton while refetching, even when stale series data is available.",
    },
    {
      name: "skeleton",
      type: "{ count?: number; series?: number; below?: boolean }",
      description:
        "Loading footprint hints for bar positions, legend entries, and whether the optional lower strip is expected.",
    },
    { name: "title", type: "string", required: true, description: "Header title." },
    { name: "subtitle", type: "string", description: "Secondary line under the title." },
    {
      name: "headline",
      type: "{ value: string; caption?: string } | null",
      description: "Big number above the chart with a caption. Rolls when it changes.",
    },
    {
      name: "aside",
      type: "ReactNode | null",
      description: "Right side of the headline row, e.g. a secondary stat.",
    },
    {
      name: "format",
      type: "(value: number) => string",
      default: "compact (1.2k)",
      description: "Formats ticks, the tooltip and the hidden table.",
    },
    {
      name: "onSelect",
      type: "(index: number) => void",
      description:
        "Called when a column is hovered, clicked or reached with the arrow keys.",
    },
    {
      name: "strings",
      type: "Partial<DivergingBarsLabels>",
      description:
        'Your own UI strings (loading announcement, legend group, screen-reader text), for translating. Right-to-left works under `dir="rtl"`; the plot still runs left to right.',
    },
    {
      name: "className",
      type: "string",
      description: "Extra classes for the root element.",
    },
  ],
  types: `type DivergingSeries = {
  id: string;
  label: string;
  values: number[]; // one per label
  color?: string; // any CSS color
};

// Legend chips toggle series; at least one stacked series stays on.
// The tooltip total is the stack; the series below is listed but not added in.`,
};
