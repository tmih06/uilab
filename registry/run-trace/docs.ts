import type { ComponentDocs } from "@/lib/docs/types";

export const docs: ComponentDocs = {
  usage: `import { RunTrace, type TraceSpan } from "@/components/ui/run-trace";

// Map your tracer's spans (OpenTelemetry, Langfuse, agent SDK events) to TraceSpan.
export function Trace({ spans, elapsedMs }: { spans: TraceSpan[]; elapsedMs: number }) {
  return (
    <RunTrace
      data={{ spans, elapsedMs }}
      onZoom={(span) => analytics.track("trace_zoom", { span: span?.name })}
    />
  );
}

// While the run is live, leave endMs undefined on open spans and
// re-render with a growing elapsedMs (e.g. from requestAnimationFrame).

// Pass null while the first trace payload is in flight. When refetching,
// keep the stale payload for shape hints and set loading.
export function TraceState({ query }: { query: TraceQuery }) {
  return (
    <RunTrace
      data={query.data ? toTraceData(query.data) : null}
      loading={query.isRefetching}
      skeleton={{ count: 8, rows: 4 }}
    />
  );
}`,
  props: [
    {
      name: "data",
      type: "{ spans: TraceSpan[]; elapsedMs: number } | null",
      required: true,
      description:
        "Spans of one run with offsets from its start. elapsedMs drives running spans and the time axis. Pass null while the first payload loads.",
    },
    {
      name: "loading",
      type: "boolean",
      default: "false",
      description:
        "Force the layout-preserving skeleton while refetching, even when stale data is available.",
    },
    {
      name: "skeleton",
      type: "{ count?: number; rows?: number }",
      description:
        "Shape hints for the loading state; count is the number of span or breakdown-row placeholders and rows reserves flame lanes.",
    },
    {
      name: "view",
      type: '"flame" | "breakdown"',
      default: '"flame"',
      description:
        "Flame is a zoomable flame graph: click a span to fill the width with it, Esc or the breadcrumb to zoom out. Breakdown totals time, tokens or cost per tool and model.",
    },
    {
      name: "onZoom",
      type: "(span: TraceSpan | null) => void",
      description:
        "Called when the flame graph zooms into a span, or back to the whole run.",
    },
    {
      name: "locale",
      type: "string",
      default: '"en-US"',
      description: "BCP 47 locale for costs and percentages.",
    },
    {
      name: "labels",
      type: "Partial<RunTraceLabels>",
      description:
        'Your own UI strings (loading announcement, span kinds, hints, footer, screen-reader text), for translating. Right-to-left works under `dir="rtl"`; the time axis still runs left to right.',
    },
    {
      name: "className",
      type: "string",
      description: "Extra classes for the root section.",
    },
  ],
  types: `type TraceSpan = {
  id: string;
  parentId?: string;       // nests the span under another one
  name: string;
  kind: "llm" | "tool" | "agent" | "retrieval";
  startMs: number;         // offset from the start of the run
  endMs?: number;          // undefined while running
  model?: string;
  tokens?: { input: number; output: number };
  costUsd?: number;
  status?: "ok" | "error";
};`,
};
