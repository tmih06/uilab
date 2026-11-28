import type { ComponentDocs } from "@/lib/docs/types";

export const docs: ComponentDocs = {
  usage: `import { UsageSummary } from "@/components/ui/usage-summary";

export function Billing({ report }: { report: UsageReport }) {
  return (
    <UsageSummary
      data={{
        models: [
          { id: "opus", name: "Claude Opus 5.5" },
          { id: "sonnet", name: "Claude Sonnet 5.5" },
        ],
        // One entry per day: { date: "2026-11-03", byModel: { opus: { tokens, cost } } }
        days: report.days,
        previousCost: report.previousPeriodCost,
        budget: { limit: 500, label: "Monthly budget" },
      }}
      currency="USD"
      onSelectDay={(day) => router.push(\`/usage/\${day.date}\`)}
    />
  );
}

// Pass null while the report request is in flight; keep stale data and set
// loading when refetching.
export function BillingState({ query }: { query: UsageQuery }) {
  return (
    <UsageSummary
      data={query.data ?? null}
      loading={query.isRefetching}
      skeleton={{ count: 7, models: 2, budget: true }}
    />
  );
}`,
  props: [
    {
      name: "data",
      type: "{ days: UsageDay[]; models: UsageModel[]; previousCost?: number; budget?: { limit: number; label?: string } } | null",
      required: true,
      description:
        "One entry per day with tokens and cost per model. previousCost adds a delta pill; budget adds a budget bar. Pass null while the report loads.",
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
      type: "{ count?: number; models?: number; budget?: boolean }",
      description:
        "Shape hints for the loading state: count day bars, models model rows, and whether to reserve the budget footer (defaults to the stale budget's presence, or true before data has loaded).",
    },
    {
      name: "currency",
      type: "string",
      default: '"USD"',
      description: "ISO 4217 code used to format costs.",
    },
    {
      name: "warnAt",
      type: "number",
      default: "0.8",
      description: "Share of the budget past which the budget bar turns into a warning.",
    },
    {
      name: "onSelectDay",
      type: "(day: UsageDay) => void",
      description: "Called when a bar is clicked or activated with Enter / Space.",
    },
    {
      name: "title",
      type: "string",
      default: '"Usage"',
      description: "Heading and accessible name of the card.",
    },
    {
      name: "locale",
      type: "string",
      default: '"en-US"',
      description: "BCP 47 locale for dates, costs and percentages.",
    },
    {
      name: "labels",
      type: "Partial<UsageSummaryLabels>",
      description:
        'Your own UI strings (loading, subtitle, budget states, screen-reader text), for translating. Right-to-left works under `dir="rtl"`; the days still run left to right.',
    },
    {
      name: "className",
      type: "string",
      description: "Extra classes for the root element.",
    },
  ],
  types: `type UsageModel = {
  id: string;
  name: string;
  color?: string; // any CSS color; defaults to the built-in palette
};

type UsageDay = {
  date: string; // ISO date, e.g. "2026-11-03"
  byModel: Record<string, { tokens: number; cost: number }>;
};`,
};
