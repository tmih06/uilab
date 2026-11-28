import type { ComponentDocs } from "@/lib/docs/types";

export const docs: ComponentDocs = {
  usage: `import { CheckpointTimeline } from "@/components/ui/checkpoint-timeline";

export function SessionHistory({ query }: { query: SessionQuery }) {
  // null keeps the timeline and preview space reserved while the first request
  // is in flight. Keep stale checkpoints in data when refetching.
  const checkpoints = query.data
    ? query.data.checkpoints.map((c) => ({
        id: c.id,
        label: c.summary,
        at: formatRelative(c.createdAt),
        files: c.diffStat, // [{ path, additions, deletions }]
      }))
    : null;

  return (
    <CheckpointTimeline
      data={checkpoints}
      loading={query.isRefetching}
      skeleton={{ count: 8, files: 2 }}
      onRestore={async (checkpoint) => {
        await session.rewind(checkpoint.id); // reverts files and drops later turns
      }}
    />
  );
}`,
  props: [
    {
      name: "data",
      type: "Checkpoint[] | null",
      required: true,
      description:
        "Checkpoints oldest first. The last one is treated as the current state. Pass null while they load.",
    },
    {
      name: "loading",
      type: "boolean",
      default: "false",
      description:
        "Force the layout-preserving skeleton while refetching, even when stale checkpoints are available. The timeline and preview reserve their space instead of collapsing.",
    },
    {
      name: "skeleton",
      type: "{ count?: number; files?: number }",
      description:
        "Shape hints for the loading state: count is the number of checkpoint ticks and files the number of preview file rows.",
    },
    {
      name: "variant",
      type: '"timeline" | "compact"',
      default: '"timeline"',
      description:
        "A scrubber with a preview of the hovered or selected checkpoint, or a single row with previous / next.",
    },
    {
      name: "selectedId",
      type: "string",
      description: "Controlled selection. Defaults to the latest checkpoint.",
    },
    {
      name: "onSelect",
      type: "(checkpoint: Checkpoint) => void",
      description: "Called on click, focus or arrow keys (← → Home End).",
    },
    {
      name: "onRestore",
      type: "(checkpoint: Checkpoint) => void",
      description:
        "Called after the inline confirmation. Remove the later checkpoints from data — the track trims with an animation.",
    },
    {
      name: "confirming",
      type: "boolean",
      description:
        "Controls the confirmation step. Leave unset to let the component own it.",
    },
    {
      name: "onConfirmingChange",
      type: "(confirming: boolean) => void",
      description: "Called when the user opens or cancels the confirmation.",
    },
    {
      name: "labels",
      type: "Partial<CheckpointTimelineLabels>",
      description:
        'Your own UI strings: the labels.loading announcement, headings, counts, restore buttons and screen-reader text, for translating. Right-to-left works under `dir="rtl"`; checkpoints then run from the right.',
    },
    {
      name: "className",
      type: "string",
      description: "Extra classes for the root element.",
    },
  ],
  types: `type Checkpoint = {
  id: string;
  label: string; // what the turn did
  at: string; // display time, e.g. "4m ago"
  files: { path: string; additions: number; deletions: number }[];
};`,
};
