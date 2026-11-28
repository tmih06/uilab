import type { ComponentDocs } from "@/lib/docs/types";

export const docs: ComponentDocs = {
  usage: `import { SourceList } from "@/components/ui/source-list";

// The model writes markers like [1] or [2, 3] that index into the sources it used.
// Pass null explicitly until the answer and citation payload resolves.
export function CitedAnswer({ query }: { query: AnswerQuery }) {
  return (
    <SourceList
      data={query.data ? { text: query.data.text, sources: query.data.sources } : null}
      loading={query.isRefetching}
      skeleton={{ count: 4 }}
    />
  );
}

export function SourcesTab({ answer }: { answer: Answer }) {
  return (
    <SourceList
      variant="panel"
      data={{ sources: answer.sources, claims: answer.claims }}
      onOpen={(source) => analytics.track("source_opened", { url: source.url })}
    />
  );
}`,
  props: [
    {
      name: "data",
      type: "SourceListData | null",
      required: true,
      description:
        "Sources in citation order, plus the answer text with [n] markers (footnotes) or the claims each source supports (panel). Pass null while they load.",
    },
    {
      name: "loading",
      type: "boolean",
      default: "false",
      description:
        "Force the layout-preserving skeleton while refetching, even when stale source data is available.",
    },
    {
      name: "skeleton",
      type: "{ count?: number }",
      description:
        "Shape hints for the loading state; count is the number of source placeholders before the real cardinality is known.",
    },
    {
      name: "variant",
      type: '"footnotes" | "panel"',
      default: '"footnotes"',
      description:
        "Inline markers with hover previews and a compact numbered list, or a panel grouped by site showing which claims each source backs.",
    },
    {
      name: "onOpen",
      type: "(source: Source) => void",
      description: "Called when a source link is opened.",
    },
    {
      name: "labels",
      type: "Partial<SourceListLabels>",
      description:
        'Your own UI strings (the labels.loading announcement, Sources, the panel title and counts…), for translating. Right-to-left works under `dir="rtl"`.',
    },
    {
      name: "className",
      type: "string",
      description: "Extra classes for the root element.",
    },
  ],
  types: `type Source = { id: string; title: string; url: string; snippet?: string; date?: string };

type SourceListData = {
  sources: Source[];
  text?: string; // "… [1] … [2, 3]"
  claims?: { id: string; text: string; sourceIds: string[] }[];
};`,
};
