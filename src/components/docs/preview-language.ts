import { useState } from "react";
import type { Messages } from "@/components/ui/i18n";
import { languages } from "@/lib/locales";
import type { LanguageCode } from "@/lib/locales";

export type PreviewLanguage = { code: LanguageCode; messages?: Messages };

export const english: PreviewLanguage = { code: "en" };

const isCode = (code: string): code is LanguageCode => code in languages;

export const languageChoices = Object.entries(languages).map(([value, { name }]) => ({
  value,
  label: name,
}));

/** The language of one preview, with its strings loaded before it is applied. */
export function usePreviewLanguage() {
  const [language, setLanguage] = useState(english);

  const load = async (code: string, apply: (change: () => void) => void) => {
    if (isCode(code)) {
      const messages = await languages[code].load();
      apply(() => setLanguage({ code, messages }));
    }
  };

  return { language, load, reset: () => setLanguage(english) };
}
