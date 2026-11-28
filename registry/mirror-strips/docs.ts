import type { ComponentDocs } from "@/lib/docs/types";

export const docs: ComponentDocs = {
  usage: `import { MirrorStrips } from "@/components/ui/mirror-strips";

// A contract review: where each side edited, round by round.
export function RedlineRounds({ review }: { review: Review }) {
  return (
    <MirrorStrips
      title="Edits by page"
      subtitle={\`\${review.pages} pages · \${review.rounds.length} rounds\`}
      columns={review.pageLabels}
      rows={review.rounds.map((r, i) => ({
        id: r.id,
        label: r.name,
        sublabel: r.date,
        up: r.theirEdits,
        down: r.ourRedlines,
        current: i === review.rounds.length - 1,
      }))}
      series={{ up: { label: "Their edits" }, down: { label: "Our redlines" } }}
      marks={review.openClauses.map((c) => ({ column: c.page, label: c.ref, note: c.title }))}
    />
  );
}

// Pass null while the comparison request is in flight; keep stale data and
// set loading when refetching.
export function ComparisonState({ query }: { query: ComparisonQuery }) {
  return (
    <MirrorStrips
      title="Edits by page"
      columns={query.data?.pageLabels ?? null}
      rows={query.data?.rows ?? null}
      loading={query.isRefetching}
      skeleton={{ count: query.data?.rows.length ?? 4, columns: 42 }}
      series={{ up: { label: "Their edits" }, down: { label: "Our redlines" } }}
    />
  );
}`,
  props: [
    {
      name: "columns",
      type: "string[] | null",
      required: true,
      description: "One label per column. Every few are drawn under the chart.",
    },
    {
      name: "rows",
      type: "MirrorRow[] | null",
      required: true,
      description: "Each row has one count per column above the line and one below.",
    },
    {
      name: "series",
      type: "{ up: { label; color? }; down: { label; color? } }",
      required: true,
      description:
        "Names and colors for the two sides. Defaults to foreground above, brand below.",
    },
    {
      name: "loading",
      type: "boolean",
      default: "false",
      description:
        "Force the fixed-footprint skeleton while refetching, even when stale comparison data is available.",
    },
    {
      name: "skeleton",
      type: "{ count?: number; columns?: number }",
      description:
        "Loading footprint hints: row and column counts. Falls back to stale data, then representative defaults.",
    },
    { name: "title", type: "string", required: true, description: "Header title." },
    { name: "subtitle", type: "string", description: "Secondary line under the title." },
    {
      name: "marks",
      type: "MirrorMark[] | null",
      description:
        "Columns pinned with a label above the chart and a note in the tooltip.",
    },
    {
      name: "onSelect",
      type: "(column: number) => void",
      description: "Called when a column is hovered or reached with the arrow keys.",
    },
    {
      name: "labels",
      type: "Partial<MirrorStripsLabels>",
      description:
        'Your own UI strings (loading announcement, dot scale note, screen-reader hint), for translating. Right-to-left works under `dir="rtl"`; columns still run left to right.',
    },
    {
      name: "locale",
      type: "string",
      description: "BCP 47 locale for row totals. Defaults to en-US.",
    },
    {
      name: "className",
      type: "string",
      description: "Extra classes for the root element.",
    },
  ],
  types: `type MirrorRow = {
  id: string;
  label: string;
  sublabel?: string;
  up: number[];
  down: number[];
  current?: boolean; // emphasized label and total
};

type MirrorMark = { column: number; label: string; note?: string };

// Stacks hold up to five dots each way; bigger counts switch to one dot per group.`,
};
