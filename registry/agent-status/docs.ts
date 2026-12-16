import type { ComponentDocs } from "@/lib/docs/types";

export const docs: ComponentDocs = {
  usage: `import { AgentStatus } from "@/components/ui/agent-status";

export function RunStatus({ run }: { run: AgentRun }) {
  return (
    <AgentStatus
      data={{
        label: run.currentStep.title,      // "Running the test suite"
        detail: run.currentStep.detail,    // "vitest run site"
        startedAt: run.startedAt,
        steps: run.finishedSteps.map((step) => ({
          id: step.id,
          label: step.title,
          durationMs: step.durationMs,
        })),
        status: run.status, // "working" | "done" | "stopped" | "error"
      }}
      maxSteps={3}
      onStop={() => run.abort()}
    />
  );
}

// Pass null while the run status is in flight.
export function RunStatusState({ query }: { query: AgentRunQuery }) {
  return (
    <AgentStatus
      data={query.data ? toAgentStatus(query.data) : null}
      loading={query.isRefetching}
      skeleton={{ count: 2 }}
    />
  );
}`,
  props: [
    {
      name: "data",
      type: "AgentStatusData | null",
      required: true,
      description:
        "The current step, a changing detail, the start time for the timer, finished steps and the run status. Pass null while the first payload loads.",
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
      default: "{ count: 2 }",
      description:
        "Shape hints for the loading state; count is the number of finished-step placeholders.",
    },
    {
      name: "onStop",
      type: "() => void",
      description: "Shows a Stop button while the agent is working.",
    },
    {
      name: "maxSteps",
      type: "number",
      default: "3",
      description:
        "How many finished steps to show above the current one. 0 shows a single line.",
    },
    {
      name: "labels",
      type: "Partial<AgentStatusLabels>",
      description:
        'Your own UI strings (loading, final states, Stop button and screen-reader text), for translating. Right-to-left works under `dir="rtl"`.',
    },
    {
      name: "className",
      type: "string",
      description: "Extra classes for the root element.",
    },
  ],
  types: `type AgentStatusData = {
  label: string;
  detail?: string;
  startedAt: number; // ms since epoch
  steps?: { id: string; label: string; durationMs?: number }[];
  status?: "working" | "done" | "stopped" | "error";
};`,
};
