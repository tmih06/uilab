"use client";

import { AnimatePresence } from "motion/react";
import { useEffect, useState } from "react";
import { I18nProvider } from "@/components/ui/i18n";
import { languages } from "@/lib/locales";
import { Demo } from "./demo";
import type { PreviewLanguage } from "./preview-language";

type Props = {
  slug: string;
  variant: string;
  /** False when the component arrives by morph, which is its entrance. */
  entrance: boolean;
  language: PreviewLanguage;
};

/** A live demo that can start at rest. Key it to remount the component. */
export function PreviewDemo({ entrance, language, ...props }: Props) {
  // `initial={false}` reaches every Motion element inside. Rendering once more
  // after mount lets elements added later animate in as usual.
  const [, setMounted] = useState(false);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(frame);
  }, []);

  const { code, messages } = language;

  return (
    <I18nProvider locale={languages[code].locale} messages={messages}>
      <AnimatePresence initial={entrance}>
        {/* A language without demo copy of its own shows the English content. */}
        <Demo key="demo" {...props} locale={code === "ar" ? "ar" : "en"} />
      </AnimatePresence>
    </I18nProvider>
  );
}
