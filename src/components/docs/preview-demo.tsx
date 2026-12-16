"use client";

import { AnimatePresence } from "motion/react";
import { useEffect, useState } from "react";
import { I18nProvider } from "@/components/ui/i18n";
import { Skeleton } from "@/components/ui/loading-skeleton";
import { languages } from "@/lib/locales";
import type { PlaygroundValues } from "@/lib/playground";
import { PlaygroundPropsProvider } from "@/lib/playground-runtime";
import type { PlaygroundRuntimeContext } from "@/lib/playground-runtime";
import { Demo } from "./demo";
import type { PreviewLanguage } from "./preview-language";

type Props = {
  slug: string;
  variant: string;
  /** Runs the demo's own sequence, where it has one. */
  autoplay?: boolean;
  /** False when the component arrives by morph, which is its entrance. */
  entrance: boolean;
  language: PreviewLanguage;
  /** Live playground values, threaded to the demo. */
  playground?: PlaygroundValues;
  /** Universal prop overrides from the detail page's dynamic inspector. */
  overrides?: PlaygroundRuntimeContext;
};

/** A live demo that can start at rest. Key it to remount the component. */
export function PreviewDemo({ entrance, language, overrides, ...props }: Props) {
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
      <PlaygroundPropsProvider value={overrides}>
        <AnimatePresence initial={entrance}>
          {/* A language without demo copy of its own shows the English content.
              The fallback stands in while a slow demo chunk loads, so the stage
              never sits blank. */}
          <Demo
            key="demo"
            {...props}
            locale={code === "ar" ? "ar" : "en"}
            fallback={
              <div
                aria-hidden="true"
                data-fallback=""
                className="flex w-full max-w-md flex-col gap-3"
              >
                <Skeleton className="h-4 w-2/5" />
                <Skeleton className="h-9 w-full rounded-full" />
                <Skeleton className="h-4 w-1/3" />
                <Skeleton className="h-9 w-full rounded-full" />
                <Skeleton className="h-4 w-3/5" />
              </div>
            }
          />
        </AnimatePresence>
      </PlaygroundPropsProvider>
    </I18nProvider>
  );
}
