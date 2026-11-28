import type { ComponentDocs } from "@/lib/docs/types";

export const docs: ComponentDocs = {
  usage: `import { RadialDots } from "@/components/ui/radial-dots";

export function RunsByHour({ stats }: { stats: HourlyStats }) {
  return (
    <RadialDots
      title="Runs by hour"
      subtitle="Last 7 days, UTC"
      labels={stats.hours} // "00" … "23"
      series={[
        { id: "people", label: "Started by people", values: stats.manual },
        { id: "scheduled", label: "Scheduled", values: stats.scheduled },
      ]}
      center={{ value: \`\${stats.medianSeconds} s\`, caption: "per run" }}
      onSelect={(hour) => filterRuns(hour)}
    />
  );
}

// Pass null while the telemetry request is in flight; keep stale data and
// set loading when refetching.
export function CycleState({ query }: { query: RunsQuery }) {
  return (
    <RadialDots
      title="Runs by hour"
      labels={query.data?.labels ?? null}
      series={query.data?.series ?? null}
      center={query.data?.center ?? null}
      loading={query.isRefetching}
      skeleton={{ count: 24 }}
    />
  );
}`,
  props: [
    {
      name: "labels",
      type: "string[] | null",
      required: true,
      description: "One label per sector, clockwise from the top.",
    },
    {
      name: "series",
      type: "RadialSeries[] | null",
      required: true,
      description: "Stacked outward in order. The busiest sector fills every ring.",
    },
    {
      name: "loading",
      type: "boolean",
      default: "false",
      description:
        "Force the fixed-footprint skeleton while refetching, even when stale cycle data is available.",
    },
    {
      name: "skeleton",
      type: "{ count?: number }",
      description:
        "Loading footprint hint for the number of radial positions. Falls back to stale labels, then 24.",
    },
    { name: "title", type: "string", required: true, description: "Header title." },
    { name: "subtitle", type: "string", description: "Secondary line under the title." },
    {
      name: "center",
      type: "{ value: string; caption?: string } | null",
      required: true,
      description:
        "Headline in the middle. Hovering a sector shows its numbers there instead.",
    },
    {
      name: "axis",
      type: "number[]",
      description:
        "Indexes of the labels drawn around the edge. Defaults to the four quarters.",
    },
    {
      name: "format",
      type: "(value: number) => string",
      description: "Formats sector values. Defaults to 1,234.",
    },
    {
      name: "onSelect",
      type: "(index: number) => void",
      description: "Called when a sector is hovered or reached with the arrow keys.",
    },
    {
      name: "strings",
      type: "Partial<RadialDotsLabels>",
      description:
        'Your own UI strings (loading announcement and screen-reader hints), for translating. Right-to-left works under `dir="rtl"`; the cycle still runs clockwise.',
    },
    {
      name: "locale",
      type: "string",
      description: "BCP 47 locale for the default number format. Defaults to en-US.",
    },
    {
      name: "className",
      type: "string",
      description: "Extra classes for the root element.",
    },
  ],
  types: `type RadialSeries = {
  id: string;
  label: string;
  values: number[]; // one per sector
  color?: string;   // defaults to brand, foreground, muted
};`,
};
