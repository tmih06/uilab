"use client";

import { ArrowCounterClockwise } from "@phosphor-icons/react";
import { motion } from "motion/react";
import { Tabs as UiTabs, TabsList, TabsPanel, TabsTab } from "@ui-sdk/react/tabs";
import { useRef, useState } from "react";
import { ThemeToggle } from "@/components/site/theme-toggle";
import { Button } from "@/components/ui/action-button";
import { Segmented } from "@/components/ui/segmented-control";
import { shellFrame } from "@/components/ui/surface";
import { EASE_OUT } from "@/lib/motion-tokens";
import { cn } from "@/lib/utils";
import type { DemoLocale } from "./demo";
import { locales } from "./locales";
import { FpsMeter } from "./fps-meter";
import { PreviewDemo } from "./preview-demo";
import { morphPreview } from "./preview-morph";
import { useForcedMotion, usePreviewTheme } from "./preview-tools";
import { prefetchSource, SourceCode } from "./source-code";

export function ComponentPreview({
  slug,
  variants,
  rtl = false,
  className,
}: {
  slug: string;
  variants: Array<string>;
  /** Shows an LTR/RTL switch for components that support right-to-left. */
  rtl?: boolean;
  className?: string;
}) {
  const [variant, setVariant] = useState(variants[0]);
  const [locale, setLocale] = useState<DemoLocale>("en");
  const dir = locale === "en" ? "ltr" : "rtl";
  const [run, setRun] = useState(0);
  const [entrance, setEntrance] = useState(true);
  const stage = useRef<HTMLDivElement>(null);
  const { theme, toggle } = usePreviewTheme();
  const [reduced, setReduced] = useForcedMotion();

  // Remounting puts the demo back as it started, entrance included.
  const replay = () => {
    setEntrance(true);
    setRun((n) => n + 1);
  };
  // A new variant or language morphs from the old one instead of entering.
  const swap = (change: () => void, keyboard: boolean) =>
    morphPreview(
      stage.current,
      () => {
        change();
        setEntrance(false);
        setRun((n) => n + 1);
      },
      keyboard,
    );

  return (
    <UiTabs
      defaultValue="preview"
      className={cn(
        shellFrame,
        "flex flex-col gap-1.5 text-foreground",
        theme,
        className,
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 p-0.5">
        <TabsList
          aria-label="Preview or code"
          className="inline-flex h-8 items-center rounded-full bg-foreground/[0.05] p-0.5"
        >
          {["preview", "code"].map((value) => (
            <TabsTab
              key={value}
              value={value}
              onPointerEnter={value === "code" ? () => prefetchSource(slug) : undefined}
              className="h-full rounded-full px-3.5 text-[0.8125rem] font-medium text-muted-foreground capitalize transition-colors hover:text-foreground data-selected:bg-surface-raised data-selected:text-foreground"
            >
              {value}
            </TabsTab>
          ))}
        </TabsList>
        <div className="flex flex-wrap items-center gap-2">
          {rtl && (
            <Segmented
              label="Language"
              options={languages}
              value={locale}
              onValueChange={(next, { keyboard }) =>
                swap(() => setLocale(next), keyboard)
              }
            />
          )}
          {variants.length > 1 && (
            <Segmented
              label="Variant"
              options={choices(variants)}
              value={variant}
              onValueChange={(next, { keyboard }) =>
                swap(() => setVariant(next), keyboard)
              }
            />
          )}
          <Segmented
            label="Motion"
            options={choices(motions)}
            value={reduced ? "Reduced" : "System"}
            onValueChange={(next) => {
              setReduced(next === "Reduced");
              replay();
            }}
          />
          <ThemeToggle label="Toggle preview theme" onClick={toggle} />
          <ResetButton run={run} onReset={replay} />
        </div>
      </div>
      <TabsPanel value="preview" keepMounted className="data-closed:hidden">
        <div className="relative isolate flex min-h-[480px] items-center justify-center overflow-hidden rounded-2xl bg-surface-inset dot-board px-4 py-12 sm:px-10 sm:py-16">
          <div
            ref={stage}
            dir={dir}
            lang={locale}
            data-testid="component-demo"
            data-motion={reduced ? "reduced" : undefined}
            data-entrance={entrance ? undefined : "off"}
            className="flex w-full justify-center"
          >
            <PreviewDemo
              key={`${variant}-${run}`}
              slug={slug}
              variant={variant}
              locale={locale}
              entrance={entrance}
            />
          </div>
          <div dir="ltr" className="absolute bottom-3 left-3">
            <FpsMeter />
          </div>
        </div>
      </TabsPanel>
      <TabsPanel value="code" keepMounted>
        <SourceCode slug={slug} title={`components/ui/${slug}.tsx`} />
      </TabsPanel>
    </UiTabs>
  );
}

/** Plain strings as segmented options. */
export const choices = <T extends string>(values: ReadonlyArray<T>) =>
  values.map((value) => ({ value, label: value }));

export const languages = locales.map((value) => ({ value, label: value.toUpperCase() }));

/** "System" follows the device; "Reduced" tries the reduced mode on this preview. */
export const motions = ["System", "Reduced"] as const;

export function ResetButton({ run, onReset }: { run: number; onReset: () => void }) {
  return (
    <Button onClick={onReset}>
      <motion.span
        key={run}
        initial={{ rotate: run ? -360 : 0 }}
        animate={{ rotate: 0 }}
        transition={{ duration: 0.5, ease: EASE_OUT }}
        className="inline-flex"
      >
        <ArrowCounterClockwise weight="bold" className="size-3.5" aria-hidden="true" />
      </motion.span>
      Reset
    </Button>
  );
}
