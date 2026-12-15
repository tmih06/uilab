"use client";

import {
  ArrowCounterClockwise,
  CaretLeft,
  CaretRight,
  DotsSixVertical,
} from "@phosphor-icons/react";
import { motion } from "motion/react";
import { useRef, useState, useSyncExternalStore } from "react";
import type {
  CSSProperties,
  KeyboardEvent,
  PointerEvent as ReactPointerEvent,
} from "react";
import { ThemeToggle } from "@/components/site/theme-toggle";
import { getEntry } from "@/lib/catalog";
import { Button } from "@/components/ui/action-button";
import { Slider } from "@/components/ui/range-slider";
import { Segmented } from "@/components/ui/segmented-control";
import { Panel, shellFrame } from "@/components/ui/surface";
import { languages } from "@/lib/locales";
import { EASE_OUT } from "@/lib/motion-tokens";
import { fallbackSnippet, playgroundDefaults } from "@/lib/playground";
import { floating, scrolling } from "@/lib/recipes";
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

/** The smallest share of the demo area the stage can shrink to. */
const MIN_STAGE = 35;
/** Floating panel width plus its end inset and the gap before it. */
const CONTROLS_RESERVED = 362;
/** Stage scroll padding on each side at sm and up. */
const STAGE_PADDING = 40;

const CONTROLS_KEY = "uilab:playground-controls";

/** The stored panel preference, read once after hydration. */
const neverSubscribe = () => () => {};
const readControlsStored = () => {
  try {
    return window.localStorage.getItem(CONTROLS_KEY);
  } catch {
    return null;
  }
};

const backgroundOptions: Array<{ value: StageBackground; label: string }> = [
  { value: "dots", label: "Dots" },
  { value: "plain", label: "Plain" },
];

/**
 * The component playground: an edge-to-edge dotted stage with the controls
 * sitting directly on the canvas at the right, where they can slide away,
 * and a tool dock over the stage. Below lg the controls become a normal
 * block under the stage. Prop controls update the demo in place; variant
 * and language keep the morph.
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
  // Server and first client render agree on open; a stored closed wins after mount.
  const storedControls = useSyncExternalStore(
    neverSubscribe,
    readControlsStored,
    () => null,
  );
  const [controlsOverride, setControlsOverride] = useState<boolean | null>(null);
  const controlsOpen = controlsOverride ?? storedControls !== "closed";
  const setControlsOpen = (next: boolean) => {
    try {
      window.localStorage.setItem(CONTROLS_KEY, next ? "open" : "closed");
    } catch {
      // Blocked storage keeps the preference for this session only.
    }
    // Keep the pre-paint dataset (set by the index.html bootstrap) in step,
    // so the CSS override and React state never disagree.
    if (next) {
      delete document.documentElement.dataset.uilabControls;
    } else {
      document.documentElement.dataset.uilabControls = "closed";
    }
    setControlsOverride(next);
  };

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
    const reserved = controlsOpen ? CONTROLS_RESERVED + STAGE_PADDING : STAGE_PADDING * 2;
    const available = box.width - 12 - reserved;
    if (available <= 0) {
      return;
    }
    setStageWidth(
      clampStage(((clientX - box.left - 6 - STAGE_PADDING) / available) * 100),
    );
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

  const handleStyle: CSSProperties = { insetInlineEnd: controlsOpen ? 356 : 34 };
  const pillStyle: CSSProperties = { insetInlineEnd: controlsOpen ? 360 : 16 };

  return (
    <div
      ref={container}
      className={cn(
        shellFrame,
        "relative flex flex-col gap-1.5 text-foreground lg:h-[calc(100dvh-4.75rem)] lg:min-h-[440px]",
        theme,
        className,
      )}
    >
      <Panel className="relative isolate flex min-h-[420px] flex-1 overflow-hidden lg:min-h-0">
        {/* The dot board is its own layer so it can fade out under the
            controls column (pg-dots-fade) while the panel fill stays put. */}
        {background === "dots" && (
          <div
            aria-hidden="true"
            className={cn(
              "pointer-events-none absolute inset-0 dot-board",
              controlsOpen && "pg-dots-fade",
            )}
          />
        )}
        <div
          className={cn(
            scrolling.y,
            "pg-stage-scroll relative flex min-h-0 min-w-0 flex-1 px-4 py-12 sm:px-10 sm:py-16",
            controlsOpen && "lg:pe-[362px]",
          )}
        >
          <div
            ref={stage}
            dir={languages[language.code].dir}
            lang={language.code}
            data-testid="component-demo"
            data-motion={reduced ? "reduced" : undefined}
            data-entrance={entrance ? undefined : "off"}
            style={{ width: `${stageWidth}%` }}
            className="m-auto flex min-w-0 justify-center"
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
        <div dir="ltr" className="absolute start-4 bottom-4 z-20 hidden lg:block">
          <FpsMeter />
        </div>
        <div
          className={cn(
            "pointer-events-none absolute inset-x-0 bottom-3 z-20 flex justify-center px-3",
            // Center the dock in the stage area left of the floating panel,
            // so it never slides under it at narrow lg widths.
            controlsOpen && "lg:pe-[362px]",
          )}
        >
          <div
            className={cn(
              floating,
              "pointer-events-auto flex max-w-full flex-wrap items-center justify-center gap-x-1.5 gap-y-1 rounded-full bg-surface-raised px-2 py-1.5",
            )}
          >
            <div className="hidden lg:block">
              <Slider
                label="Stage width"
                value={stageWidth}
                defaultValue={100}
                min={MIN_STAGE}
                max={100}
                step={5}
                format={(value) => `${value}%`}
                onValueChange={setStageWidth}
                className="w-36"
              />
            </div>
            <Segmented
              label="Stage background"
              options={backgroundOptions}
              value={background}
              onValueChange={(next) => setBackground(next)}
            />
            <ThemeToggle label="Toggle preview theme" onClick={toggle} />
            <ResetButton run={run} onReset={replay} />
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
          style={handleStyle}
          onPointerDown={startDrag}
          onPointerMove={dragTo}
          onKeyDown={onHandleKey}
          className="pg-stage-handle absolute inset-y-0 z-20 hidden w-5 cursor-col-resize touch-none items-center justify-center lg:flex"
        >
          <span className="flex size-6 items-center justify-center rounded-full bg-surface-raised text-muted-foreground shadow-[0_2px_3px_rgba(0,0,0,0.18)]">
            <DotsSixVertical weight="bold" className="size-3.5" aria-hidden="true" />
          </span>
        </div>
      </Panel>
      <Button
        variant="raised"
        aria-expanded={controlsOpen}
        aria-label={controlsOpen ? "Hide controls" : "Show controls"}
        onClick={() => setControlsOpen(!controlsOpen)}
        style={pillStyle}
        className="pg-controls-toggle absolute top-5 z-40 hidden lg:inline-flex"
      >
        {controlsOpen ? (
          <CaretRight weight="bold" className="size-3.5" aria-hidden="true" />
        ) : (
          <CaretLeft weight="bold" className="size-3.5" aria-hidden="true" />
        )}
        {controlsOpen ? "Hide controls" : "Show controls"}
      </Button>
      <div
        data-testid="playground-controls"
        className={cn(
          // Anchored top with a max height: the panel hugs the tallest tab
          // (the tab panels stack in one grid cell) instead of stretching
          // the full section height, and only scrolls inside a tab when the
          // viewport is too short for even the tallest tab.
          "pg-controls-panel flex min-h-0 flex-col transition-[transform,visibility] duration-300 ease-ui-out motion-reduce:transition-none lg:absolute lg:end-4 lg:top-4 lg:z-30 lg:max-h-[calc(100%-2rem)] lg:w-[330px]",
          controlsOpen
            ? "lg:visible lg:translate-x-0"
            : "lg:invisible lg:translate-x-[calc(100%+2rem)] rtl:lg:-translate-x-[calc(100%+2rem)]",
        )}
      >
        {/* No card behind the controls: they sit on the stage canvas itself.
            Each control keeps its own raised fill, which reads against the
            inset canvas in both themes (see the canvas-fill e2e). */}
        <div className="flex min-h-0 min-w-0 flex-col">
          <PlaygroundPanel
            name={getEntry(slug)?.name ?? slug}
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
            snippet={snippet}
            onResetAll={resetAll}
          />
        </div>
      </div>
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
