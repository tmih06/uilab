import type { ComponentDocs } from "@/lib/docs/types";

export const docs: ComponentDocs = {
  usage: `import { StreamingMessage, type StreamingMessageData } from "@/components/ui/streaming-message";

export function AssistantTurn({ message }: { message: StreamingMessageData }) {
  // Append text deltas to message.content as they arrive and flip status to
  // "done" on message_stop (or "error" if the stream breaks).
  return (
    <StreamingMessage
      data={message}
      model="Claude Opus 5.5"
      onCopy={(text) => analytics.track("copy_message", { length: text.length })}
      onRetry={() => chat.regenerate(message.id)}
    />
  );
}

// Pass null while the first payload is in flight; keep stale data and set
// loading when refetching so the skeleton keeps the filled footprint.
export function AssistantTurnState({ query }: { query: MessageQuery }) {
  return (
    <StreamingMessage
      data={query.data ? toStreamingMessage(query.data) : null}
      loading={query.isRefetching}
      skeleton={{ count: 3 }}
      model="Claude Opus 5.5"
    />
  );
}`,
  props: [
    {
      name: "data",
      type: "StreamingMessageData | null",
      required: true,
      description:
        "The message: content so far, status, optional reasoning, citations and error. Update it on every delta. Pass null while the first payload loads.",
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
      default: "{ count: 3 }",
      description:
        "Shape hints for the loading state; count is the number of content line placeholders.",
    },
    {
      name: "model",
      type: "string",
      default: '"Assistant"',
      description: "Name shown in the message header.",
    },
    {
      name: "showHeader",
      type: "boolean",
      default: "true",
      description:
        "Show the avatar and model row. Turn it off inside a thread that already labels each turn.",
    },
    {
      name: "onCopy",
      type: "(content: string) => void",
      description: "Called after the content is copied to the clipboard.",
    },
    {
      name: "onRetry",
      type: "() => void",
      description: "Shows Retry on errors and Regenerate when done.",
    },
    {
      name: "labels",
      type: "Partial<StreamingMessageLabels>",
      description:
        'Your own UI strings (loading, Responding…, Thought for 4s, Retry…), for translating. Right-to-left works under `dir="rtl"`; inline code stays left to right.',
    },
    {
      name: "className",
      type: "string",
      description: "Extra classes for the root article.",
    },
  ],
  types: `type StreamingMessageData = {
  content: string;          // paragraphs split on blank lines; \`code\` and **bold** supported
  status: "streaming" | "done" | "error";
  reasoning?: {
    text: string;
    streaming?: boolean;    // shows "Thinking…" and keeps the panel open
    durationMs?: number;    // "Thought for 4s" once finished
  };
  citations?: { id: string; title: string; url: string; source?: string }[];
  error?: string;
};`,
};
