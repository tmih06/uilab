import type { ComponentDocs } from "@/lib/docs/types";

export const docs: ComponentDocs = {
  usage: `import { UserMessage } from "@/components/ui/user-message";

export function Prompt({ message }: { message: Message }) {
  return (
    <UserMessage
      data={{
        id: message.id,
        content: message.text,
        attachments: message.files,
        sentAt: formatTime(message.createdAt),
        status: message.status, // "sending" | "sent" | "failed"
        edited: message.edited,
      }}
      onEdit={(text) => chat.editAndResend(message.id, text)}
      onRetry={() => chat.resend(message.id)}
    />
  );
}

// Pass null while a stored message is in flight; keep stale data and set
// loading when refetching so the skeleton keeps the filled footprint.
export function PromptState({ query }: { query: MessageQuery }) {
  return (
    <UserMessage
      data={query.data ? toUserMessage(query.data) : null}
      loading={query.isRefetching}
      skeleton={{ count: 2 }}
    />
  );
}`,
  props: [
    {
      name: "data",
      type: "UserMessageData | null",
      required: true,
      description:
        "The prompt text, attachments, display time and delivery status. Pass null while the first payload loads.",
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
        "Shape hints for the loading state; count is the number of message line placeholders.",
    },
    {
      name: "onEdit",
      type: "(text: string) => void",
      description:
        "Save & resend from the inline editor (Enter saves, Shift+Enter adds a line, Esc cancels). The edit action is hidden without it.",
    },
    {
      name: "onRetry",
      type: "() => void",
      description: "Shows a Retry button when the status is failed.",
    },
    {
      name: "onCopy",
      type: "(text: string) => void",
      description: "Called after the text is copied to the clipboard.",
    },
    {
      name: "labels",
      type: "Partial<UserMessageLabels>",
      description:
        'Your own UI strings (loading, Sent, Not sent, Save & resend, file sizes…), for translating. Right-to-left works under `dir="rtl"`.',
    },
    { name: "className", type: "string", description: "Extra classes for the root." },
  ],
  types: `type UserMessageData = {
  id: string;
  content: string;
  attachments?: { id: string; name: string; kind: "image" | "file"; size?: number; previewUrl?: string }[];
  sentAt?: string;            // display time, e.g. "14:02"
  status?: "sending" | "sent" | "failed";
  edited?: boolean;
};`,
};
