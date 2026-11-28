import type { ComponentDocs } from "@/lib/docs/types";

export const docs: ComponentDocs = {
  usage: `import { PromptSuggestions } from "@/components/ui/prompt-suggestions";
import { ChartBar, Globe } from "@phosphor-icons/react";

// Empty chat. data stays null until the first suggestion request resolves.
export function StarterPrompts({ query }: { query: SuggestionsQuery }) {
  return (
    <PromptSuggestions
      heading="What should we work on?"
      data={query.data ?? null}
      loading={query.isRefetching}
      skeleton={{ count: 4 }}
      onSelect={(_, prompt) => chat.send(prompt)}
    />
  );
}

// Loaded starter cards
<PromptSuggestions
  heading="What should we work on?"
  data={[
    { id: "i18n", icon: Globe, title: "Localize the onboarding flow", hint: "German and Japanese" },
    { id: "chart", icon: ChartBar, title: "Chart last month's signups", hint: "By plan" },
  ]}
  onSelect={(_, prompt) => chat.send(prompt)}
/>

// Follow-ups under an answer. refreshing keeps the current chips visible;
// loading is for replacing the whole set with the skeleton.
<PromptSuggestions
  variant="chips"
  data={answer.followUps}
  refreshing={answer.loadingMore}
  onRefresh={() => chat.suggestMore(answer.id)}
  onSelect={(_, prompt) => chat.send(prompt)}
/>`,
  props: [
    {
      name: "data",
      type: "PromptSuggestion[] | null",
      required: true,
      description:
        "Suggestions in display order. New ids animate in, old ones out. Pass null while they load; an empty array is valid loaded empty data.",
    },
    {
      name: "loading",
      type: "boolean",
      default: "false",
      description:
        "Force the layout-preserving skeleton while refetching, even when stale suggestions are available.",
    },
    {
      name: "skeleton",
      type: "{ count?: number }",
      description:
        "Shape hints for the loading state; count is the number of card or chip placeholders before the real cardinality is known.",
    },
    {
      name: "variant",
      type: '"cards" | "chips"',
      default: '"cards"',
      description:
        "Cards with icon and hint for an empty chat; wrapping chips for follow-ups.",
    },
    {
      name: "onSelect",
      type: "(suggestion, prompt: string) => void",
      required: true,
      description:
        "Called with the suggestion and the text to send (`prompt` or the title).",
    },
    {
      name: "onRefresh",
      type: "() => void",
      description: "Shows a refresh button after the chips.",
    },
    {
      name: "refreshing",
      type: "boolean",
      default: "false",
      description:
        "Spins the refresh icon and disables the current chips. Unlike loading, it keeps the loaded suggestions visible.",
    },
    {
      name: "heading",
      type: "string",
      description: "Label above the suggestions; also their accessible name.",
    },
    {
      name: "labels",
      type: "Partial<PromptSuggestionsLabels>",
      description:
        'Your own UI strings (the labels.loading announcement, More suggestions, list names for screen readers…), for translating. Right-to-left works under `dir="rtl"`.',
    },
    { name: "className", type: "string", description: "Extra classes for the root." },
  ],
  types: `type PromptSuggestion = {
  id: string;
  title: string;
  hint?: string;   // second line on cards
  icon?: Icon;     // from @phosphor-icons/react
  prompt?: string; // text to send; defaults to the title
};`,
};
