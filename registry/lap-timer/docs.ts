import type { ComponentDocs } from "@/lib/docs/types";

export const docs: ComponentDocs = {
  usage: `import { LapTimer } from "@/components/ui/lap-timer";

export function PipelineLap({ run }: { run: PipelineRun }) {
  // Re-render on a frame clock (or every 100 ms) while the run is live.
  const elapsed = useElapsed(run.startedAt, run.finishedAt);

  return (
    <LapTimer
      title="Pipeline lap"
      subtitle={\`eval run \${run.id}\`}
      lap={\`Lap \${run.attempt}\`}
      elapsed={elapsed}
      best={run.bestLap} // seconds
      running={!run.finishedAt}
      sectors={run.stages.map((stage) => ({
        id: stage.id,
        label: stage.name, // "retrieve", "generate", "score"
        best: stage.bestSplit,
        split: stage.finishedAt ? stage.duration : undefined,
      }))}
    />
  );
}

// Pass null payload fields while the first lap payload is in flight.
// When refetching, keep the stale sectors for their count and set loading.
export function PipelineLapState({ query }: { query: PipelineRunQuery }) {
  return (
    <LapTimer
      title="Pipeline lap"
      sectors={query.data ? toSectors(query.data) : null}
      elapsed={query.data ? elapsedSeconds(query.data) : null}
      loading={query.isRefetching}
      skeleton={{ count: 3 }}
    />
  );
}`,
  props: [
    {
      name: "sectors",
      type: "LapSector[] | null",
      required: true,
      description:
        "Stages in order. Each one paints its arc on the dial; the first one without a split is the running one. Pass null while loading.",
    },
    {
      name: "elapsed",
      type: "number | null",
      required: true,
      description:
        "Seconds since the lap started. Drives the hand and the clock. Pass null while loading.",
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
        "Shape hints for the loading state; count is the number of sector rows.",
    },
    {
      name: "best",
      type: "number",
      default: "sum of sector bests",
      description:
        "Best full lap in seconds. Marked on the dial and used for the delta next to the clock.",
    },
    {
      name: "running",
      type: "boolean",
      default: "true",
      description:
        "Whether the lap is still going. When false, the last split ends the lap.",
    },
    {
      name: "dial",
      type: "number",
      default: "auto",
      description:
        "Seconds per turn of the dial. Left out, it picks the smallest of 10 s, 15 s, 20 s, 30 s, 1 min… that fits the best lap.",
    },
    { name: "title", type: "string", required: true, description: "Header title." },
    { name: "subtitle", type: "string", description: "Secondary line under the title." },
    {
      name: "lap",
      type: "string",
      description: 'Label above the dial next to the sector count, e.g. "Lap 3".',
    },
    {
      name: "aside",
      type: "ReactNode",
      description: "Extra content at the end of the header, e.g. a status pill.",
    },
    {
      name: "format",
      type: "(seconds: number) => string",
      default: "s.toFixed(1) + ' s'",
      description: "Formats split times and the best lap. The clock is always mm:ss.t.",
    },
    {
      name: "labels",
      type: "Partial<LapTimerLabels>",
      description:
        'Your own UI strings (loading announcement, deltas, table headings, screen-reader text), for translating. Right-to-left works under `dir="rtl"`; the dial keeps turning clockwise.',
    },
    {
      name: "className",
      type: "string",
      description: "Extra classes for the root element.",
    },
  ],
  types: `type LapSector = {
  id: string;
  label: string;  // stage name
  best: number;   // best split, seconds
  split?: number; // seconds, once the stage is done
};`,
};
