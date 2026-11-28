import type { ComponentDocs } from "@/lib/docs/types";

export const docs: ComponentDocs = {
  usage: `import { StatusPill } from "@/components/ui/status-pill";
import { TickGauge } from "@/components/ui/tick-gauge";

export function SuccessRate({ ok, total }: { ok: number; total: number }) {
  const rate = ok / total;
  return (
    <TickGauge
      title="Tool call success"
      subtitle="warehouse.query · last 24 h"
      value={rate}
      target={0.99}
      targetLabel="SLO 99%"
      caption={\`\${total - ok} of \${total} failed\`}
      aside={<StatusPill tone={rate >= 0.99 ? "positive" : "negative"}>{rate >= 0.99 ? "Within SLO" : "Below SLO"}</StatusPill>}
    />
  );
}

// Pass null while the check-run request is in flight; keep the stale value
// and set loading when refetching.
export function GaugeState({ query }: { query: GaugeQuery }) {
  return (
    <TickGauge
      title="Success rate"
      value={query.data?.rate ?? null}
      loading={query.isRefetching}
      caption={query.data ? query.data.passing + " of " + query.data.total + " checks" : null}
      target={0.95}
      targetLabel="target"
    />
  );
}`,
  props: [
    {
      name: "value",
      type: "number | null",
      required: true,
      description: "Current value, 0–1. Pass null while loading.",
    },
    {
      name: "loading",
      type: "boolean",
      default: "false",
      description:
        "Force the fixed-footprint skeleton while refetching, even when a stale value is available.",
    },
    { name: "title", type: "string", required: true, description: "Header title." },
    { name: "subtitle", type: "string", description: "Secondary line under the title." },
    {
      name: "target",
      type: "number",
      description: "Goal, 0–1. Ticks between the value and the target turn red.",
    },
    {
      name: "targetLabel",
      type: "string",
      description: "Label under the right end of the arc.",
    },
    {
      name: "caption",
      type: "string | null",
      description:
        "Line under the big number. Pass null while it loads; omit it when the gauge has no caption.",
    },
    {
      name: "format",
      type: "(value: number) => string",
      description: "Formats the big number. Defaults to a percent with one decimal.",
    },
    {
      name: "ticks",
      type: "number",
      default: "44",
      description: "Number of ticks on the arc.",
    },
    {
      name: "aside",
      type: "ReactNode",
      description: "Right side of the header, e.g. a status pill.",
    },
    {
      name: "labels",
      type: "Partial<TickGaugeLabels>",
      description:
        'Your own UI strings (loading announcement and screen-reader target text), for translating. Right-to-left works under `dir="rtl"`; the arc still fills clockwise.',
    },
    {
      name: "locale",
      type: "string",
      description: "BCP 47 locale for the default percent format. Defaults to en-US.",
    },
    {
      name: "className",
      type: "string",
      description: "Extra classes for the root element.",
    },
  ],
  types: `// Exposed as role="meter" with the value, caption and target in aria-valuetext.
// Ticks fill in order on mount; later values recolor them in place.`,
};
