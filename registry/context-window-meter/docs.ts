import type { ComponentDocs } from "@/lib/docs/types";

export const docs: ComponentDocs = {
  usage: `import { useState } from "react";
import { ContextWindowMeter } from "@/components/ui/context-window-meter";

export function ContextUsage({ usage }: { usage: Usage }) {
  const [compacting, setCompacting] = useState(false);

  return (
    <ContextWindowMeter
      data={{
        limit: 200_000,
        model: "opus-5.5",
        segments: [
          { id: "history", label: "Conversation", tokens: usage.history },
          { id: "files", label: "Workspace files", tokens: usage.files },
          { id: "tools", label: "MCP tools", tokens: usage.tools, pinned: true },
          { id: "system", label: "Instructions", tokens: usage.system, pinned: true },
        ],
      }}
      warnAt={0.8}
      compacting={compacting}
      onCompact={async () => {
        setCompacting(true);
        await agent.compact(); // summarize older turns
        setCompacting(false);
      }}
    />
  );
}

// Pass null while the usage request is in flight; keep stale data and set
// loading when refetching.
export function ContextUsageState({ query }: { query: UsageQuery }) {
  return (
    <ContextWindowMeter
      data={query.data ? toMeterData(query.data) : null}
      loading={query.isRefetching}
      skeleton={{ count: 4 }}
    />
  );
}`,
  props: [
    {
      name: "data",
      type: "{ limit: number; segments: ContextSegment[]; model?: string } | null",
      required: true,
      description:
        "The model's context limit, token counts per segment in fill order, and an optional model name shown as a tag. Pass null while the counts load.",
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
      type: "{ count?: number }",
      description:
        "Shape hints for the loading state; count is the number of legend row placeholders (card variant).",
    },
    {
      name: "warnAt",
      type: "number",
      default: "0.8",
      description:
        "Share of the limit where the tinted warning zone starts. Past it the count turns orange and the inline row shows Compact.",
    },
    {
      name: "onCompact",
      type: "() => void",
      description:
        "Shows a Compact button (always in the card, past `warnAt` inline). Summarize or drop context here.",
    },
    {
      name: "compacting",
      type: "boolean",
      default: "false",
      description: "Puts the Compact button in its loading state.",
    },
    {
      name: "variant",
      type: '"card" | "inline"',
      default: '"card"',
      description:
        "A panel with a 100-cell grid (1% per cell) and a legend, or a 20-cell row for a composer footer.",
    },
    {
      name: "locale",
      type: "string",
      default: '"en-US"',
      description: "BCP 47 locale for token counts and percentages.",
    },
    {
      name: "labels",
      type: "Partial<ContextWindowMeterLabels>",
      description:
        'Your own UI strings (loading, button, captions, screen-reader text), for translating. Right-to-left works under `dir="rtl"`; the cells fill from the right.',
    },
    {
      name: "className",
      type: "string",
      description: "Extra classes for the root element.",
    },
  ],
  types: `type ContextSegment = {
  id: string;
  label: string;
  tokens: number;
  detail?: string; // secondary text, e.g. "4 open"
  pinned?: boolean; // shows a lock next to the label
  color?: string; // any CSS color; defaults to the built-in palette
};`,
};
