"use client";

import type { DemoLocale } from "@/components/docs/demo";
import { Kbd, KeyCombo } from "./key-hint";

type Copy = {
  rows: Array<[label: string, keys: string]>;
  /** Inline sentences, split around the key chips. */
  press: string;
  toSearch: string;
  newLine: string;
  opensCommands: string;
  mentionsFile: string;
  stopsAgent: string;
};

const copy: Record<DemoLocale, Copy> = {
  en: {
    rows: [
      ["Search", "mod+k"],
      ["New chat", "mod+shift+o"],
      ["Send", "enter"],
      ["New line", "shift+enter"],
      ["Stop generating", "esc"],
    ],
    press: "Press",
    toSearch: "to search chats,",
    newLine: "for a new line.",
    opensCommands: "opens commands,",
    mentionsFile: "mentions a file,",
    stopsAgent: "stops the agent.",
  },
  ar: {
    rows: [
      ["بحث", "mod+k"],
      ["محادثة جديدة", "mod+shift+o"],
      ["إرسال", "enter"],
      ["سطر جديد", "shift+enter"],
      ["إيقاف التوليد", "esc"],
    ],
    press: "اضغط",
    toSearch: "للبحث في المحادثات،",
    newLine: "لسطر جديد.",
    opensCommands: "يفتح الأوامر،",
    mentionsFile: "يشير إلى ملف،",
    stopsAgent: "يوقف الوكيل.",
  },
};

export default function KeyHintDemo({
  variant,
  locale = "en",
}: {
  variant?: string;
  locale?: DemoLocale;
}) {
  const text = copy[locale];
  if (variant === "Inline") {
    return (
      <div className="flex max-w-sm flex-col gap-3 text-sm text-muted-foreground">
        <p>
          {text.press} <KeyCombo keys="mod+k" /> {text.toSearch}{" "}
          <KeyCombo keys="shift+enter" /> {text.newLine}
        </p>
        <p>
          <Kbd>/</Kbd> {text.opensCommands} <Kbd>@</Kbd> {text.mentionsFile}{" "}
          <Kbd>Esc</Kbd> {text.stopsAgent}
        </p>
      </div>
    );
  }
  return (
    <div className="flex flex-col items-center gap-5">
      <ul className="w-64">
        {text.rows.map(([label, keys]) => (
          <li
            key={keys}
            className="flex items-center justify-between rounded-xl px-3 py-2 text-sm"
          >
            {label}
            <KeyCombo keys={keys} />
          </li>
        ))}
      </ul>
      <div className="flex items-center gap-2">
        <KeyCombo keys="mod+k" size="md" />
        <Kbd size="md">A</Kbd>
        <Kbd size="md">↑</Kbd>
      </div>
    </div>
  );
}
