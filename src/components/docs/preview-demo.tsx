"use client";

import { AnimatePresence } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import { I18nProvider } from "@/components/ui/i18n";
import { Skeleton } from "@/components/ui/loading-skeleton";
import { languages } from "@/lib/locales";
import type { PlaygroundValues } from "@/lib/playground";
import { PlaygroundPropsProvider } from "@/lib/playground-runtime";
import type { PlaygroundRuntimeContext } from "@/lib/playground-runtime";
import { PlaygroundStateProvider } from "@/lib/playground-state";
import type { PlaygroundScalar } from "@/lib/playground-state";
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
  /** The inspector's complete live values, including snapshots. */
  playgroundStateValues?: PlaygroundValues;
  /** Writes a demo interaction back into the inspector's shared values. */
  onPlaygroundValueChange?: (key: string, value: PlaygroundScalar) => void;
};

/** A live demo that can start at rest. Key it to remount the component. */
export function PreviewDemo({
  entrance,
  language,
  overrides,
  playgroundStateValues,
  onPlaygroundValueChange,
  ...props
}: Props) {
  // `initial={false}` reaches every Motion element inside. Rendering once more
  // after mount lets elements added later animate in as usual.
  const [, setMounted] = useState(false);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(frame);
  }, []);

  const { code, messages } = language;
  const skeletonVariant = props.variant === "Skeleton";
  // Loading is injected as a live prop below. Keeping it out of the demo's
  // playground values stops demos from swapping to their null-data fallback.
  const demoPlayground = useMemo(() => {
    if (!props.playground || props.playground.loading === undefined) {
      return props.playground;
    }
    const next = { ...props.playground };
    delete next.loading;
    return next;
  }, [props.playground]);
  // Skeleton examples exercise the layout-preserving path: representative
  // filled data with loading forced on the primary component.
  const scopedOverrides = useMemo(() => {
    if (!skeletonVariant) {
      return overrides;
    }
    const primaryTarget =
      overrides?.primaryTarget ??
      props.slug
        .split("-")
        .map((part) => part[0].toUpperCase() + part.slice(1))
        .join("");
    return {
      slug: props.slug,
      primaryTarget,
      syncCallbacks: overrides?.syncCallbacks,
      onSnapshot: overrides?.onSnapshot,
      onPropChange: overrides?.onPropChange,
      byTarget: {
        ...overrides?.byTarget,
        "*": {
          ...overrides?.byTarget?.["*"],
          loading: { __pg: "value", value: true } as const,
        },
      },
    };
  }, [overrides, props.slug, skeletonVariant]);

  return (
    <I18nProvider locale={languages[code].locale} messages={messages}>
      <PlaygroundPropsProvider value={scopedOverrides}>
        <PlaygroundStateProvider
          values={playgroundStateValues}
          onValueChange={onPlaygroundValueChange}
        >
          <AnimatePresence initial={entrance}>
            {/* A language without demo copy of its own shows the English content.
                The fallback stands in while a slow demo chunk loads, so the stage
                never sits blank. */}
            <Demo
              key="demo"
              {...props}
              variant={skeletonVariant ? undefined : props.variant}
              playground={demoPlayground}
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
        </PlaygroundStateProvider>
      </PlaygroundPropsProvider>
    </I18nProvider>
  );
}
