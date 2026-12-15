"use client";

import {
  ArrowCounterClockwise,
  DotsSixVertical,
  SidebarSimple,
} from "@phosphor-icons/react";
import { motion } from "motion/react";
import { useRef, useState } from "react";
import type {
  CSSProperties,
  KeyboardEvent,
  PointerEvent as ReactPointerEvent,
} from "react";
import { ThemeToggle } from "@/components/site/theme-toggle";
import { Button, IconButton } from "@/components/ui/action-button";
import { Panel, shellFrame } from "@/components/ui/surface";
import { useDocsChrome } from "@/lib/docs-chrome";
import { languages } from "@/lib/locales";
import { EASE_OUT } from "@/lib/motion-tokens";
import { fallbackSnippet, playgroundDefaults } from "@/lib/playground";
import { scrolling } from "@/lib/recipes";
import { cn } from "@/lib/utils";
import { FpsMeter } from "./fps-meter";
import { containNavigation } from "./contain-navigation";
import { PlaygroundPanel } from "./playground-panel";
import type { StageBackground } from "./playground-panel";
import { getPlayground } from "./playground-registry";
import { PreviewDemo } from "./preview-demo";
import { usePreviewLanguage } from "./preview-language";
import { morphPreview } from "./preview-morph";
import { useForcedMotion, usePreviewTheme } from "./preview-tools";

const startDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
  event.preventDefault();
  event.currentTarget.focus();
  event.currentTarget.setPointerCapture(event.pointerId);
};

/** The smallest share of the stage column the demo area can shrink to. */
const MIN_STAGE = 35;
/** Controls panel width plus the gaps around it, in the basis calculation. */
const CONTROLS_WIDTH = 346;

/**
 * The component playground: the live demo on a stage at the left, controls
 * at the right, source and docs below (the detail page owns those). The
 * stage column can be dragged narrower to test container responsiveness;
 * prop controls update the demo in place, while variant and language keep
 * the morph and still remount.
 */
export function ComponentPreview({
  slug,
  variants,
  className,
}: {
  slug: string;
  variants: Array<string>;
  className?: string;
}) {
  const { sidebarOpen, toggleSidebar } = useDocsChrome();
  const [variant, setVariant] = useState(variants[0]);
  const { language, load, reset: resetLanguage } = usePreviewLanguage();
  const [run, setRun] = useState(0);
  const [entrance, setEntrance] = useState(true);
  const stage = useRef<HTMLDivElement>(null);
  const container = useRef<HTMLDivElement>(null);
  const { theme, mode, setMode, toggle } = usePreviewTheme();
  const [reduced, setReduced] = useForcedMotion();
  const [background, setBackground] = useState<StageBackground>("dots");
  const [stageWidth, setStageWidth] = useState(100);

  const playground = getPlayground(slug);
  const controls = playground?.controls ?? [];
  const [values, setValues] = useState(() => playgroundDefaults(controls));

  let snippet = fallbackSnippet(controls, values, variant);
  if (playground?.usage) {
    try {
      snippet = playground.usage(values, variant);
    } catch {
      // A broken snippet builder falls back to the values object.
    }
  }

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

  const onVariantChange = (next: string, keyboard: boolean) => {
    if (next !== variant) {
      swap(() => setVariant(next), keyboard);
    }
  };
  const onLanguageChange = (next: string, keyboard: boolean) => {
    if (next !== language.code) {
      void load(next, (change) => swap(change, keyboard));
    }
  };
  const onMotionChange = (next: boolean) => {
    setReduced(next);
    replay();
  };
  /** Prop controls update the demo in place: no remount, state kept. */
  const onControlChange = (key: string, value: string | number | boolean) =>
    setValues((current) => ({ ...current, [key]: value }));

  const resetAll = () => {
    setValues(playgroundDefaults(controls));
    setVariant(variants[0]);
    resetLanguage();
    setMode("system");
    setReduced(false);
    setBackground("dots");
    setStageWidth(100);
    replay();
  };

  const clampStage = (percent: number) =>
    Math.min(100, Math.max(MIN_STAGE, Math.round(percent)));

  const stageFromPointer = (clientX: number) => {
    const box = container.current?.getBoundingClientRect();
    if (!box) {
      return;
    }
    const available = box.width - 12 - CONTROLS_WIDTH;
    if (available <= 0) {
      return;
    }
    setStageWidth(clampStage(((clientX - box.left - 6) / available) * 100));
  };

  const dragTo = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.buttons & 1) {
      stageFromPointer(event.clientX);
    }
  };

  const onHandleKey = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "ArrowRight" || event.key === "ArrowUp") {
      setStageWidth((width) => clampStage(width + 5));
      event.preventDefault();
    } else if (event.key === "ArrowLeft" || event.key === "ArrowDown") {
      setStageWidth((width) => clampStage(width - 5));
      event.preventDefault();
    } else if (event.key === "Home") {
      setStageWidth(MIN_STAGE);
      event.preventDefault();
    } else if (event.key === "End") {
      setStageWidth(100);
      event.preventDefault();
    }
  };

  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- a CSS custom property is not in CSSProperties
  const stageBasis = {
    "--stage-basis": `calc((100% - ${CONTROLS_WIDTH}px) * ${stageWidth / 100})`,
  } as CSSProperties;

  return (
    <div
      ref={container}
      className={cn(
        shellFrame,
        "flex flex-col gap-1.5 text-foreground lg:h-[calc(100dvh-4.75rem)] lg:min-h-[440px] lg:flex-row",
        theme,
        className,
      )}
    >
      <Panel
        style={stageBasis}
        className={cn(
          "relative isolate flex min-h-[420px] overflow-hidden lg:min-h-0 lg:shrink-0 lg:[flex-basis:var(--stage-basis)]",
          background === "dots" && "dot-board",
        )}
      >
        <div
          className={cn(
            scrolling.y,
            "flex min-h-0 min-w-0 flex-1 px-4 py-12 sm:px-10 sm:py-16",
          )}
        >
          <div
            ref={stage}
            dir={languages[language.code].dir}
            lang={language.code}
            data-testid="component-demo"
            data-motion={reduced ? "reduced" : undefined}
            data-entrance={entrance ? undefined : "off"}
            className="m-auto flex w-full min-w-0 justify-center"
            onClick={containNavigation}
          >
            <PreviewDemo
              key={`${variant}-${language.code}-${run}`}
              slug={slug}
              language={language}
              variant={variant}
              entrance={entrance}
              playground={values}
            />
          </div>
        </div>
        <div className="pointer-events-none absolute inset-x-3 bottom-3 z-20 flex items-center justify-between gap-2">
          <div dir="ltr" className="pointer-events-auto">
            <FpsMeter />
          </div>
          <div className="pointer-events-auto flex items-center gap-1.5">
            <IconButton
              icon={SidebarSimple}
              iconWeight="bold"
              label={sidebarOpen ? "Close sidebar" : "Open sidebar"}
              aria-pressed={sidebarOpen}
              className="hidden lg:inline-flex"
              onClick={toggleSidebar}
            />
            <ResetButton run={run} onReset={replay} />
            <ThemeToggle label="Toggle preview theme" onClick={toggle} />
          </div>
        </div>
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize stage"
          aria-valuemin={MIN_STAGE}
          aria-valuemax={100}
          aria-valuenow={stageWidth}
          aria-valuetext={`Stage width ${stageWidth}%`}
          tabIndex={0}
          onPointerDown={startDrag}
          onPointerMove={dragTo}
          onKeyDown={onHandleKey}
          className="absolute inset-y-0 end-1.5 z-20 hidden w-5 cursor-col-resize touch-none items-center justify-center lg:flex"
        >
          <span className="flex size-6 items-center justify-center rounded-full bg-surface-raised text-muted-foreground shadow-[0_2px_3px_rgba(0,0,0,0.18)]">
            <DotsSixVertical weight="bold" className="size-3.5" aria-hidden="true" />
          </span>
        </div>
      </Panel>
      <Panel className="flex min-h-0 flex-col lg:w-[340px] lg:shrink-0">
        <PlaygroundPanel
          controls={controls}
          values={values}
          onControlChange={onControlChange}
          variants={variants}
          variant={variant}
          onVariantChange={onVariantChange}
          languageCode={language.code}
          onLanguageChange={onLanguageChange}
          themeMode={mode}
          onThemeModeChange={setMode}
          reduced={reduced}
          onMotionChange={onMotionChange}
          stageBackground={background}
          onStageBackgroundChange={setBackground}
          stageWidth={stageWidth}
          onStageWidthChange={setStageWidth}
          snippet={snippet}
          onResetAll={resetAll}
        />
      </Panel>
    </div>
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
