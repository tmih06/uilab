import type { ComponentDocs } from "@/lib/docs/types";

export const docs: ComponentDocs = {
  usage: `import { ToolCallBlock, type ToolCall } from "@/components/ui/tool-call-block";

// Map your SDK's tool-use events onto ToolCall and re-render as they change.
function toToolCall(part: ToolUsePart): ToolCall {
  return {
    id: part.id,
    name: part.name,
    args: part.input,
    status: part.state === "output-available" ? "success" : part.state === "error" ? "error" : "running",
    durationMs: part.durationMs,
    result: part.output,
    error: part.errorText,
  };
}

export function ToolCalls({ parts }: { parts: ToolUsePart[] }) {
  return parts.map((part) => (
    <ToolCallBlock
      key={part.id}
      data={toToolCall(part)}
      onRetry={(call) => agent.retryToolCall(call.id)}
    />
  ));
}

// Pass null while the tool-call payload is in flight; keep the stale call and
// set loading when refetching so the skeleton keeps the filled footprint.
export function ToolCallState({ query }: { query: ToolCallQuery }) {
  return (
    <ToolCallBlock
      data={query.data ? toToolCall(query.data) : null}
      loading={query.isRefetching}
      skeleton={{ count: 4 }}
    />
  );
}`,
  props: [
    {
      name: "data",
      type: "ToolCall | null",
      required: true,
      description:
        "The tool call. While status is running the duration counts up on its own; pass durationMs once it settles. Pass null while the first payload loads.",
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
      default: "{ count: 4 }",
      description:
        "Shape hints for the loading state; count is the number of argument and result line placeholders when the block is open.",
    },
    {
      name: "defaultOpen",
      type: "boolean",
      default: "false",
      description: "Start with arguments and result expanded.",
    },
    {
      name: "onRetry",
      type: "(call: ToolCall) => void",
      description: "Shows a Retry button next to the error when the call failed.",
    },
    {
      name: "labels",
      type: "Partial<ToolCallBlockLabels>",
      description:
        'Your own UI strings: loading, status names, section titles, Retry and screen-reader text, for translating. Right-to-left works under `dir="rtl"`; arguments and results stay left to right.',
    },
    {
      name: "className",
      type: "string",
      description: "Extra classes for the root element.",
    },
  ],
  types: `type ToolCall = {
  id: string;
  name: string;                 // "web.search", "fs.read"
  args: Record<string, unknown>;
  status: "pending" | "running" | "success" | "error";
  durationMs?: number;
  result?: string | Record<string, unknown>;
  error?: string;
};`,
};
