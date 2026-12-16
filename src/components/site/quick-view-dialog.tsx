"use client";

import { X } from "@phosphor-icons/react";
import { ArrowUpRight } from "@phosphor-icons/react";
import type { CSSProperties, MouseEvent, ReactNode, Ref } from "react";
import { useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";
import { containNavigation } from "@/components/docs/contain-navigation";
import { PreviewDemo } from "@/components/docs/preview-demo";
import { languageChoices, usePreviewLanguage } from "@/components/docs/preview-language";
import { choices, motions, ResetButton } from "@/components/docs/component-preview";
import { CopySetup } from "@/components/docs/copy-setup";
import { FpsMeter } from "@/components/docs/fps-meter";
import { PlayButton } from "@/components/docs/play-button";
import { morphPreview } from "@/components/docs/preview-morph";
import { useForcedMotion, usePreviewTheme } from "@/components/docs/preview-tools";
import { useWalkthrough } from "@/components/docs/use-walkthrough";
import { IconButton } from "@/components/ui/action-button";
import { ButtonLink } from "@/components/ui/link";
import {
  DialogBackdrop,
  DialogClose,
  DialogDescription,
  DialogPopup,
  DialogRoot,
  DialogTitle,
} from "@/components/ui/modal-sheet";
import { Segmented } from "@/components/ui/segmented-control";
import { Panel, shellFrame } from "@/components/ui/surface";
import type { CatalogEntry } from "@/lib/catalog";
import { setOverlayHost } from "@/lib/overlay-host";
import { languages } from "@/lib/locales";
import { cn } from "@/lib/utils";
import { CardInfo } from "./card-info";
import { FitStage } from "./fit-stage";
import { CLOSE_MS, createMorph } from "./quick-view-morph";
import { setQuickViewOpen } from "./quick-view-store";
import { blendToPageTheme } from "./return-theme";
import { ThemeToggle } from "./theme-toggle";

export type QuickViewTarget = {
  entry: CatalogEntry;
  /** The card the preview grows out of and shrinks back into. */
  origin: HTMLElement;
  fresh?: boolean;
  /** The card's text block, so the preview wraps it the same way. */
  infoSize: { width: number; height: number } | null;
  /** The component at full size, so the preview can make room for all of it. */
  demoHeight: number;
  id: number;
};

/** Leaves a dashed outline in the grid while the card is up in the preview. */
function setPlaceholder(card: HTMLElement, empty: boolean) {
  card.parentElement?.toggleAttribute("data-placeholder", empty);
}

/** The measurements the preview's layout classes read. */
function sizes(demoHeight: number, infoWidth: number) {
  const stage = `max(28rem, ${demoHeight + 96}px)`;
  const style: CSSProperties & Record<"--stage" | "--beside" | "--side", string> = {
    "--stage": stage,
    // Less headroom than stacked: the buttons are not over the demo here.
    "--beside": `max(36rem, ${demoHeight + 36}px)`,
    // Wide enough for the buttons at the top of the column.
    "--side": `${Math.max(infoWidth, 320)}px`,
  };
  return style;
}

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function QuickViewDialog({ target }: { target: QuickViewTarget }) {
  const { entry, origin, fresh, infoSize, demoHeight } = target;
  const [open, setOpen] = useState(true);
  const [closing, setClosing] = useState(false);
  // The live demo mounts only once the panel is at rest: demos measure
  // themselves on mount, which goes wrong while they are still being scaled.
  const [landed, setLanded] = useState(reducedMotion);
  const morph = useRef<ReturnType<typeof createMorph> | null>(null);
  const leaving = useRef(false);
  const sheet = useRef<HTMLElement | null>(null);
  const playground = useRef<PlaygroundHandle>(null);
  const { theme, toggle, follow } = usePreviewTheme();
  const [reduced, setReduced] = useForcedMotion();

  const attach = useCallback(
    (panel: HTMLDivElement | null) => {
      sheet.current = panel;
      if (!panel || morph.current) {
        return;
      }
      if (!reducedMotion()) {
        // Measures the card, so it has to run before the card is hidden.
        const created = createMorph(origin, panel);
        morph.current = created;
        void created.arrived.then((arrived) => {
          if (arrived) {
            setLanded(true);
          }
        });
      }
      setPlaceholder(origin, true);
      setOverlayHost(panel.closest<HTMLElement>('[role="dialog"]'));
    },
    [origin],
  );

  // Once the preview exists, card walkthroughs stop behind it. This is an
  // effect so a replacing dialog marks it open after the old one's cleanup.
  useEffect(() => {
    setQuickViewOpen(true);
  }, []);

  // Only an unmount while still open has a placeholder to clear. A closed dialog
  // stays mounted until the next one replaces it, which may own this card by then.
  useEffect(
    () => () => {
      if (!leaving.current) {
        setPlaceholder(origin, false);
        setQuickViewOpen(false);
        setOverlayHost(null);
      }
    },
    [origin],
  );

  // The demo is lazy, so wait for it to put something on screen.
  useEffect(() => {
    if (!landed) {
      return;
    }
    let frame = 0;
    let tries = 0;
    const check = () => {
      const demo = document.querySelector('[data-testid="component-demo"]');
      tries += 1;
      if (demo?.firstElementChild || tries > 60) {
        morph.current?.handOver();
      } else {
        frame = requestAnimationFrame(check);
      }
    };
    frame = requestAnimationFrame(check);
    return () => cancelAnimationFrame(frame);
  }, [landed]);

  const close = async () => {
    if (leaving.current) {
      return;
    }
    leaving.current = true;
    // First, so the way back moves as the device asks, not as the preview was set.
    setReduced(false);
    setClosing(true);
    const panel = sheet.current;
    if (panel && origin.isConnected && !reducedMotion()) {
      // An open popup sits in the top layer and would not travel with the demo.
      const live = landed && !panel.querySelector(":popover-open");
      // Reads the colours before they start back, so the surfaces blend too.
      const closed = morph.current?.close(live);
      blendToPageTheme(panel, follow, CLOSE_MS);
      if (live) {
        playground.current?.restore();
      } else {
        setLanded(false);
      }
      await closed;
    } else {
      follow();
    }
    // The card has to be back before focus can return to it.
    setPlaceholder(origin, false);
    setQuickViewOpen(false);
    // Moved out before the dialog goes, or it would be hidden along with it.
    setOverlayHost(null);
    setOpen(false);
  };

  return (
    <DialogRoot
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          void close();
        }
      }}
    >
      <DialogBackdrop
        className={cn(
          "fixed inset-0 z-50 animate-fade-in bg-black/40 transition-opacity duration-[360ms] motion-reduce:transition-none dark:bg-black/60",
          closing && "opacity-0",
        )}
      />
      <DialogPopup className="fixed inset-0 z-50 m-auto h-fit w-[calc(100vw-1rem)] max-w-4xl outline-none lg:max-w-6xl">
        <div
          ref={attach}
          className={cn(
            shellFrame,
            "relative flex max-h-[calc(100dvh-1rem)] flex-col overflow-clip text-foreground lg:h-[min(var(--beside),calc(100dvh-1rem))] lg:flex-row lg:gap-1.5",
            theme,
          )}
          style={sizes(demoHeight, infoSize?.width ?? 0)}
        >
          <Playground
            entry={entry}
            live={landed}
            reduced={reduced}
            ref={playground}
            onReducedChange={setReduced}
            onThemeToggle={toggle}
            actions={
              <>
                <ButtonLink
                  href={`/components/${entry.slug}`}
                  variant="raised"
                  icon={ArrowUpRight}
                  iconWeight="bold"
                >
                  <span className="max-sm:sr-only">Open full page</span>
                </ButtonLink>
                <DialogClose
                  render={
                    <IconButton
                      icon={X}
                      iconWeight="bold"
                      variant="secondary"
                      label="Close preview"
                    />
                  }
                />
              </>
            }
          >
            <div
              className="relative z-20 flex max-w-full shrink-0 flex-col"
              style={
                infoSize
                  ? { width: infoSize.width, minHeight: infoSize.height }
                  : undefined
              }
            >
              <CardInfo
                entry={entry}
                fresh={fresh}
                full
                title={DialogTitle}
                description={DialogDescription}
              />
            </div>
          </Playground>
        </div>
      </DialogPopup>
    </DialogRoot>
  );
}

const widths = ["Full", "Phone"] as const;

/** One setting on its own row, under its name where there is room for names. */
function Setting({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-1">
      {/* The radio group already carries this as its accessible name. */}
      <span aria-hidden="true" className="text-xs text-muted-foreground max-lg:hidden">
        {name}
      </span>
      {children}
    </div>
  );
}

type PlaygroundHandle = {
  /** Morphs the component back to how the card shows it. */
  restore: () => void;
};

/** The live demo, the card's own text and the controls that tweak the demo. */
function Playground({
  entry,
  live,
  reduced,
  ref,
  onReducedChange,
  onThemeToggle,
  actions,
  children,
}: {
  entry: CatalogEntry;
  live: boolean;
  reduced: boolean;
  ref: Ref<PlaygroundHandle>;
  onReducedChange: (reduced: boolean) => void;
  onThemeToggle: (event: MouseEvent<HTMLButtonElement>) => void;
  /** Link to the full page and close, at the end of the top bar. */
  actions: ReactNode;
  children: ReactNode;
}) {
  const { slug, variants } = entry;
  const [variant, setVariant] = useState(variants[0]);
  const [width, setWidth] = useState<(typeof widths)[number]>("Full");
  const { language, load, reset: resetLanguage } = usePreviewLanguage();
  const [run, setRun] = useState(0);
  // The demo arrives by the card's morph, so it starts without an entrance.
  const [entrance, setEntrance] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  // Remounting puts the demo back as it started, entrance included.
  const remount = useCallback(() => {
    setEntrance(true);
    setRun((n) => n + 1);
  }, []);
  const walk = useWalkthrough({ slug, variant, stage, remount });
  const reset = walk.stop;
  // A new variant morphs from the old one instead of entering.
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

  useImperativeHandle(ref, () => ({
    restore() {
      const replaced = variant !== variants[0] || language.code !== "en";
      if (!replaced && width === "Full") {
        return;
      }
      morphPreview(
        stage.current,
        () => {
          setWidth("Full");
          if (replaced) {
            walk.forget();
            setVariant(variants[0]);
            resetLanguage();
            setEntrance(false);
            setRun((n) => n + 1);
          }
        },
        false,
      );
    },
  }));

  return (
    <>
      <div data-flight="chrome" className="absolute top-3 right-3 z-20 flex gap-1.5">
        <PlayButton playing={walk.playing} onPlay={walk.play} onStop={walk.stop} />
        <ResetButton run={run} onReset={reset} />
        <ThemeToggle label="Toggle preview theme" onClick={onThemeToggle} />
        {actions}
      </div>
      {/* Tall enough for the demo where the window allows; shrinks when it does not. */}
      <Panel
        data-flight="media"
        className="relative h-[var(--stage)] min-h-0 overflow-clip lg:h-auto lg:min-w-0 lg:flex-1"
      >
        {/* Fades in with the controls: the card it grows from has no dots. */}
        <div
          data-flight="chrome"
          aria-hidden="true"
          className="absolute inset-0 dot-board"
        />
        <div data-flight="chrome" dir="ltr" className="absolute bottom-3 left-3 z-20">
          <FpsMeter />
        </div>
        <div
          data-flight="media-copy"
          aria-hidden="true"
          inert
          className="pointer-events-none absolute top-0 left-0 z-10"
        />
        <div data-flight="demo" className="absolute inset-0">
          <FitStage
            frameClassName="lg:top-3"
            className={width === "Phone" ? "max-w-[24rem]" : "max-w-full"}
          >
            <div
              ref={stage}
              dir={languages[language.code].dir}
              lang={language.code}
              data-testid="component-demo"
              data-motion={reduced ? "reduced" : undefined}
              data-entrance={entrance ? undefined : "off"}
              className="flex w-full min-w-0 justify-center"
              onClick={containNavigation}
            >
              {live && (
                <PreviewDemo
                  key={`${variant}-${language.code}-${run}`}
                  slug={slug}
                  language={language}
                  variant={variant}
                  entrance={entrance}
                  autoplay={walk.autoplay}
                />
              )}
            </div>
          </FitStage>
        </div>
      </Panel>
      {/* Beside the demo, or under it on narrow screens. */}
      <div className="flex shrink-0 flex-col gap-1.5 pt-1.5 sm:flex-row sm:items-start sm:justify-between lg:min-h-0 lg:w-[var(--side)] lg:flex-col lg:items-stretch lg:justify-start lg:pt-11">
        {children}
        <div
          data-flight="chrome"
          // Relative, so hidden absolute children scroll with the column.
          className="relative flex w-full min-w-0 flex-col gap-2 p-1.5 sm:max-w-[22rem] sm:flex-1 lg:min-h-0 lg:max-w-none lg:gap-3 lg:overflow-y-auto lg:px-3"
        >
          {variants.length > 1 && (
            <Setting name="Variant">
              <Segmented
                label="Variant"
                options={choices(variants)}
                value={variant}
                onValueChange={(next, { keyboard }) =>
                  swap(() => setVariant(next), keyboard)
                }
                // Up to five names: they wrap rather than run out of the column.
                className="h-auto max-w-full flex-wrap rounded-[1.125rem] [&>button]:h-7"
              />
            </Setting>
          )}
          <Setting name="Language">
            <Segmented
              label="Language"
              options={languageChoices}
              value={language.code}
              onValueChange={(next, { keyboard }) =>
                void load(next, (change) =>
                  morphPreview(
                    stage.current,
                    () => {
                      change();
                      setEntrance(false);
                    },
                    keyboard,
                  ),
                )
              }
            />
          </Setting>
          <Setting name="Width">
            <Segmented
              label="Width"
              options={choices(widths)}
              value={width}
              onValueChange={(next, { keyboard }) =>
                morphPreview(stage.current, () => setWidth(next), keyboard)
              }
            />
          </Setting>
          <Setting name="Motion">
            <Segmented
              label="Motion"
              options={choices(motions)}
              value={reduced ? "Reduced" : "System"}
              onValueChange={(next) => {
                onReducedChange(next === "Reduced");
                reset();
              }}
            />
          </Setting>
          <section aria-label="Install" className="flex w-full flex-col gap-1.5 pt-2">
            <h3 aria-hidden="true" className="text-xs text-muted-foreground">
              Install
            </h3>
            <CopySetup slug={slug} />
          </section>
        </div>
      </div>
    </>
  );
}
