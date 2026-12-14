"use client";

import { ArrowCounterClockwise } from "@phosphor-icons/react";
import { motion } from "motion/react";
import { useCallback, useRef, useState } from "react";
import { ThemeToggle } from "@/components/site/theme-toggle";
import { Button } from "@/components/ui/action-button";
import { Segmented } from "@/components/ui/segmented-control";
import { Panel, shellFrame } from "@/components/ui/surface";
import { Tab, TabList, TabPanel, Tabs } from "@/components/ui/tab-panels";
import { languages } from "@/lib/locales";
import { EASE_OUT } from "@/lib/motion-tokens";
import { cn } from "@/lib/utils";
import { containNavigation } from "./contain-navigation";
import { FpsMeter } from "./fps-meter";
import { PlayButton } from "./play-button";
import { PreviewDemo } from "./preview-demo";
import { languageChoices, usePreviewLanguage } from "./preview-language";
import { morphPreview } from "./preview-morph";
import { useForcedMotion, usePreviewTheme } from "./preview-tools";
import { useWalkthrough } from "./use-walkthrough";
import { prefetchSource, SourceCode } from "./source-code";

export function ComponentPreview({
  slug,
  variants,
  className,
}: {
  slug: string;
  variants: Array<string>;
  className?: string;
}) {
  const [variant, setVariant] = useState(variants[0]);
  const { language, load } = usePreviewLanguage();
  const [run, setRun] = useState(0);
  const [entrance, setEntrance] = useState(true);
  const stage = useRef<HTMLDivElement>(null);
  const { theme, toggle } = usePreviewTheme();
  const [reduced, setReduced] = useForcedMotion();

  // Remounting puts the demo back as it started, entrance included.
  const replay = useCallback(() => {
    setEntrance(true);
    setRun((n) => n + 1);
  }, []);
  const walk = useWalkthrough({ slug, variant, stage, remount: replay });
  // A new variant or language morphs from the old one instead of entering.
  const swap = (change: () => void, keyboard: boolean) =>
    morphPreview(
      stage.current,
      () => {
        walk.forget();
        change();
        setEntrance(false);
        setRun((n) => n + 1);
      },
      keyboard,
    );

  return (
    <Tabs
      defaultValue="preview"
      variant="pills"
      className={cn(
        shellFrame,
        "flex flex-col gap-1.5 text-foreground",
        theme,
        className,
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 p-0.5">
        <TabList label="Preview or code">
          {["preview", "code"].map((value) => (
            <Tab
              key={value}
              value={value}
              onPointerEnter={value === "code" ? () => prefetchSource(slug) : undefined}
            >
              {value}
            </Tab>
          ))}
        </TabList>
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <Segmented
            label="Language"
            options={languageChoices}
            value={language.code}
            onValueChange={(next, { keyboard }) =>
              void load(next, (change) => swap(change, keyboard))
            }
          />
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
              walk.stop();
            }}
          />
          <ThemeToggle label="Toggle preview theme" onClick={toggle} />
          <PlayButton playing={walk.playing} onPlay={walk.play} onStop={walk.stop} />
          <ResetButton run={run} onReset={walk.stop} />
        </div>
      </div>
      <TabPanel value="preview">
        <Panel className="relative isolate flex min-h-[480px] items-center justify-center overflow-hidden dot-board px-4 py-12 sm:px-10 sm:py-16">
          <div
            ref={stage}
            dir={languages[language.code].dir}
            lang={language.code}
            data-testid="component-demo"
            data-motion={reduced ? "reduced" : undefined}
            data-entrance={entrance ? undefined : "off"}
            className="flex w-full justify-center"
            onClick={containNavigation}
          >
            <PreviewDemo
              key={`${variant}-${language.code}-${run}`}
              slug={slug}
              language={language}
              variant={variant}
              entrance={entrance}
              autoplay={walk.autoplay}
            />
          </div>
          <div dir="ltr" className="absolute bottom-3 left-3">
            <FpsMeter />
          </div>
        </Panel>
      </TabPanel>
      <TabPanel value="code">
        <SourceCode slug={slug} title={`components/ui/${slug}.tsx`} />
      </TabPanel>
    </Tabs>
  );
}

/** Plain strings as segmented options. */
export const choices = <T extends string>(values: ReadonlyArray<T>) =>
  values.map((value) => ({ value, label: value }));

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
