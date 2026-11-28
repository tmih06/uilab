import type { ComponentDocs } from "@/lib/docs/types";

export const docs: ComponentDocs = {
  usage: `import { DotHistogram } from "@/components/ui/dot-histogram";

// Show how response times spread when the agent reports on recent runs.
export function LatencyAnswer({ runs }: { runs: Run[] }) {
  return (
    <DotHistogram
      title="Response time"
      subtitle={\`Last \${runs.length} runs · timeout 15 s\`}
      values={runs.map((r) => r.seconds)}
      threshold={15}
      thresholdLabel="timed out"
      unit="runs"
      format={(v) => \`\${+v.toFixed(1)}s\`}
      onSelect={(bin) => openRuns(bin.from, bin.to)}
    />
  );
}

// Pass null while the runs request is in flight; keep stale values and set
// loading when refetching.
export function LatencyState({ query }: { query: RunsQuery }) {
  return (
    <DotHistogram
      title="Response time"
      values={query.data?.map((r) => r.seconds) ?? null}
      loading={query.isRefetching}
      threshold={15}
      thresholdLabel="timed out"
      unit="runs"
    />
  );
}`,
  props: [
    {
      name: "values",
      type: "number[] | null",
      required: true,
      description:
        "Raw samples. The component bins them and works out the median and p95. Pass null while they load.",
    },
    {
      name: "loading",
      type: "boolean",
      default: "false",
      description:
        "Force the fixed-footprint skeleton while refetching, even when stale samples are available.",
    },
    { name: "title", type: "string", required: true, description: "Header title." },
    { name: "subtitle", type: "string", description: "Secondary line under the title." },
    {
      name: "threshold",
      type: "number",
      description: "Samples at or above it are drawn red and counted in the footer.",
    },
    {
      name: "thresholdLabel",
      type: "string",
      default: '"over limit"',
      description: "What a flagged sample means, e.g. “timed out”.",
    },
    { name: "bins", type: "number", default: "48", description: "Number of columns." },
    {
      name: "unit",
      type: "string",
      default: '"samples"',
      description: "Plural name for one sample, used in the header, tooltip and footer.",
    },
    {
      name: "format",
      type: "(value: number) => string",
      description: "Formats axis labels, the median, p95 and tooltip ranges.",
    },
    {
      name: "onSelect",
      type: "(bin: DotHistogramBin) => void",
      description: "Called when a column is hovered or reached with the arrow keys.",
    },
    {
      name: "labels",
      type: "Partial<DotHistogramLabels>",
      description:
        'Your own UI strings (loading announcement, sample count, median, footer note, screen-reader text), for translating. Right-to-left works under `dir="rtl"`; the value axis still runs left to right.',
    },
    {
      name: "locale",
      type: "string",
      description: "BCP 47 locale for the sample count in the header. Defaults to en-US.",
    },
    {
      name: "className",
      type: "string",
      description: "Extra classes for the root element.",
    },
  ],
  types: `type DotHistogramBin = { from: number; to: number; count: number; flagged: boolean };

// Tall columns switch to one dot per group ("1 dot = 3 runs") so the chart keeps its height.
// Keyboard: focus the chart, then ← → Home End move between filled columns, Esc clears.`,
};
