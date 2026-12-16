"use client";

import type { DemoLocale } from "@/components/docs/demo";
import { SearchField, TextArea, TextField } from "@/components/ui/text-field";
import type { PlaygroundValues } from "@/lib/playground";
import { pgBoolean, pgText } from "@/lib/playground";
import { usePlaygroundValue } from "@/lib/playground-state";

const copy: Record<
  DemoLocale,
  {
    query: string;
    apiKey: string;
    tooShort: string;
    disabled: string;
    searchMemories: string;
    agentName: string;
    agentHint: string;
    instructions: string;
    instructionsHint: string;
  }
> = {
  en: {
    query: "glossary",
    apiKey: "API key",
    tooShort: "That key is too short.",
    disabled: "Disabled",
    searchMemories: "Search memories",
    agentName: "Agent name",
    agentHint: "Shown in traces and approvals.",
    instructions: "Instructions",
    instructionsHint: "Keep product names in English…",
  },
  ar: {
    query: "مسرد المصطلحات",
    apiKey: "مفتاح API",
    tooShort: "هذا المفتاح قصير جدًا.",
    disabled: "معطّل",
    searchMemories: "ابحث في الذاكرة",
    agentName: "اسم الوكيل",
    agentHint: "يظهر في سجلات التتبّع وطلبات الموافقة.",
    instructions: "التعليمات",
    instructionsHint: "أبقِ أسماء المنتجات بالإنجليزية…",
  },
};

export default function TextFieldDemo({
  variant,
  locale = "en",
  playground,
}: {
  variant?: string;
  locale?: DemoLocale;
  playground?: PlaygroundValues;
}) {
  const text = copy[locale];
  const [query, setQuery] = usePlaygroundValue("query", playground ? "" : text.query);
  const label = pgText(playground, "label", "");
  const placeholder = pgText(playground, "placeholder", "");
  const description = pgText(playground, "description", "");
  const error = pgText(playground, "error", "");
  const disabled = pgBoolean(playground, "disabled", false);

  if (variant === "States") {
    return (
      <div className="flex w-full max-w-sm flex-col gap-4">
        <TextField
          label={label || text.apiKey}
          placeholder={placeholder || undefined}
          description={description || undefined}
          defaultValue="sk-live-12"
          error={error || text.tooShort}
          disabled={disabled}
        />
        <TextField label={text.disabled} defaultValue="opus-5.5" disabled />
      </div>
    );
  }
  return (
    <div className="flex w-full max-w-sm flex-col gap-4">
      <SearchField
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onClear={() => setQuery("")}
        placeholder={text.searchMemories}
      />
      <TextField
        label={label || text.agentName}
        placeholder={placeholder || "release-notes"}
        description={description || text.agentHint}
        error={error || undefined}
        disabled={disabled}
      />
      <TextArea label={text.instructions} placeholder={text.instructionsHint} />
    </div>
  );
}
