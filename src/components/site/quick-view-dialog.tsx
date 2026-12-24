"use client";

import { ArrowUpRight, X } from "@phosphor-icons/react";
import type { CSSProperties, MouseEvent, ReactNode } from "react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { ResetButton } from "@/components/docs/component-preview";
import { containNavigation } from "@/components/docs/contain-navigation";
import { FpsMeter } from "@/components/docs/fps-meter";
import { PlayButton } from "@/components/docs/play-button";
import { PlaybackKeystrokes } from "@/components/docs/playback-keystrokes";
import { PreviewDemo } from "@/components/docs/preview-demo";
import { english } from "@/components/docs/preview-language";
import { usePreviewTheme } from "@/components/docs/preview-tools";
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
import { Panel, shellFrame } from "@/components/ui/surface";
import type { CatalogEntry } from "@/lib/catalog";
import { languages } from "@/lib/locales";
import { setOverlayHost } from "@/lib/overlay-host";
import { cn } from "@/lib/utils";
import { CardInfo } from "./card-info";
import { FitStage } from "./fit-stage";
import { CLOSE_MS, createMorph } from "./quick-view-morph";
import { setQuickViewOpen } from "./quick-view-store";
import { blendToPageTheme } from "./return-theme";
import { ThemeToggle } from "./theme-toggle";

const isNodeTarget = (value: EventTarget): value is Node => "nodeType" in value;

export type QuickViewTarget = {
  entry: CatalogEntry;
  /** The card the preview grows out of and shrinks back into. */
  origin: HTMLElement;
  fresh?: boolean;
  /** The card's text block, so the preview wraps it the same way. */
  infoSize: { width: number; height: number } | null;
  /** The component at full size, so the preview can size itself to fit it. */
  demoSize: { width: number; height: number };
  id: number;
};

/** Leaves a dashed outline in the grid while the card is up in the preview. */
function setPlaceholder(card: HTMLElement, empty: boolean) {
  card.parentElement?.toggleAttribute("data-placeholder", empty);
}

/** Tells the card's thumbnail to pause its live demo while the preview's own is mounted. */
function setAway(card: HTMLElement, away: boolean) {
  card.parentElement?.toggleAttribute("data-away", away);
}

/** The measurements the preview's layout classes read. */
function sizes(
  demoSize: { width: number; height: number },
  infoSize: { width: number; height: number } | null,
) {
  // Wide enough for the preview toolbar (Play, Reset, theme, link, close) to
  // sit over the info column instead of spilling across the demo stage.
  const side = Math.max(infoSize?.width ?? 0, 400);
  // Keep every preview panel a consistent, generous size, growing taller when
  // a demo needs more vertical room (including top chrome + bottom FPS clearance).
  const stage = `max(28rem, ${Math.ceil(demoSize.height) + 112}px)`;
  const beside = `max(36rem, ${Math.ceil(demoSize.height) + 84}px)`;
  const style: CSSProperties & Record<"--stage" | "--beside" | "--side", string> = {
    "--stage": stage,
    "--beside": beside,
    "--side": `${side}px`,
  };
  return style;
}

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function QuickViewDialog({ target }: { target: QuickViewTarget }) {
  const { entry, origin, fresh, infoSize, demoSize } = target;
  const [open, setOpen] = useState(true);
  // The live demo mounts only once the panel is at rest: demos measure
  // themselves on mount, which goes wrong while they are still being scaled.
  const [landed, setLanded] = useState(reducedMotion);
  const landedRef = useRef(landed);
  const morph = useRef<ReturnType<typeof createMorph> | null>(null);
  const leaving = useRef(false);
  const finished = useRef(false);
  const mounted = useRef(true);
  const backdropRef = useRef<HTMLDivElement | null>(null);
  const popupRef = useRef<HTMLDivElement | null>(null);
  const sheet = useRef<HTMLDivElement | null>(null);
  const { theme, toggle, follow } = usePreviewTheme();
  const themeRef = useRef(theme);
  const followRef = useRef(follow);

  useEffect(() => {
    landedRef.current = landed;
    themeRef.current = theme;
    followRef.current = follow;
  }, [landed, theme, follow]);

  // Runs after DialogPopup has entered the top layer and locked scroll, and
  // before the first paint — avoiding top-layer teardown and scroll-lock shifts.
  useLayoutEffect(() => {
    const panel = sheet.current;
    if (!panel || morph.current) {
      return;
    }
    if (!reducedMotion()) {
      // Measures the card, so it has to run before the card is hidden.
      const created = createMorph(origin, panel, demoSize);
      morph.current = created;
      void created.arrived.then((arrived) => {
        if (arrived) {
          setLanded(true);
        }
      });
    }
    setPlaceholder(origin, true);
    setOverlayHost(panel.closest<HTMLElement>('[role="dialog"]'));
  }, [origin, demoSize]);

  // Once the preview exists, card playback stops behind it.
  useEffect(() => {
    setQuickViewOpen(true);
  }, []);

  // Defer swapping the card's live demo until the preview mounts its own, so
  // frame 1 of the morph never stalls on unmounting and re-measuring the card.
  useEffect(() => {
    if (landed && !leaving.current) {
      setAway(origin, true);
    }
  }, [landed, origin]);

  // Only an unmount before close has restored the card has a placeholder to clear.
  // A closed dialog stays mounted until the next one replaces it, which may own this card by then.
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      if (!finished.current) {
        setPlaceholder(origin, false);
        setAway(origin, false);
        setQuickViewOpen(false);
        if (!leaving.current) {
          setOverlayHost(null);
        }
      }
    };
  }, [origin]);

  // The demo is lazy, so wait for real content (not the fallback skeleton)
  // plus one frame for FitStage to settle its scale before dissolving the copy.
  useEffect(() => {
    if (!landed) {
      return;
    }
    let frame = 0;
    let tries = 0;
    let settled = false;
    const check = () => {
      const demo = document.querySelector('[data-testid="component-demo"]');
      tries += 1;
      const ready = !!demo?.firstElementChild && !demo.querySelector("[data-fallback]");
      if ((ready && settled) || tries > 60) {
        morph.current?.handOver();
      } else {
        if (ready) {
          settled = true;
        }
        frame = requestAnimationFrame(check);
      }
    };
    frame = requestAnimationFrame(check);
    return () => cancelAnimationFrame(frame);
  }, [landed]);

  const finish = useCallback(() => {
    if (!mounted.current) {
      return;
    }
    finished.current = true;
    // The card has to be back before focus can return to it.
    setPlaceholder(origin, false);
    setAway(origin, false);
    setQuickViewOpen(false);
    // Moved out before the dialog goes, or it would be hidden along with it.
    setOverlayHost(null);
    setOpen(false);
  }, [origin]);

  const close = useCallback(async () => {
    if (leaving.current) {
      return;
    }
    leaving.current = true;
    // Toggle backdrop fade and hit-testing directly on the DOM so frame 0 of
    // collapse never triggers a React re-render of the live demo subtree.
    backdropRef.current?.setAttribute("data-closing", "");
    popupRef.current?.setAttribute("data-closing", "");
    const panel = sheet.current;
    if (panel && origin.isConnected && !reducedMotion()) {
      // An open popup sits in the top layer and would not travel with the demo.
      const live = landedRef.current && !panel.querySelector(":popover-open");
      // Reads the colours before they start back, so the surfaces blend too.
      const closed = morph.current?.close(live);
      if (themeRef.current) {
        blendToPageTheme(panel, followRef.current, CLOSE_MS);
      }
      if (!live && landedRef.current) {
        setLanded(false);
      }
      await closed;
    } else {
      followRef.current();
    }
    finish();
  }, [finish, origin]);

  // Leave the page scrollable behind the preview: scrolling or wheeling outside
  // the panel keeps scrolling the page and collapses the preview smoothly back
  // into its card.
  useLayoutEffect(() => {
    if (!open) {
      return;
    }
    let startX = window.scrollX;
    let startY = window.scrollY;
    const onResize = () => {
      // Resizing can reflow the page enough for the browser to fire a scroll
      // event without a scrolling gesture; that is not a dismissal.
      startX = window.scrollX;
      startY = window.scrollY;
    };
    const onScroll = () => {
      if (leaving.current) {
        return;
      }
      if (
        Math.abs(window.scrollY - startY) > 1 ||
        Math.abs(window.scrollX - startX) > 1
      ) {
        void close();
      }
    };
    const onWheel = (event: WheelEvent) => {
      if (leaving.current) {
        return;
      }
      if (Math.abs(event.deltaY) + Math.abs(event.deltaX) <= 2) {
        return;
      }
      const dialog = popupRef.current ?? sheet.current;
      if (
        dialog &&
        event.target &&
        isNodeTarget(event.target) &&
        dialog.contains(event.target)
      ) {
        return;
      }
      void close();
    };
    window.addEventListener("resize", onResize);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("wheel", onWheel, { passive: true });
    return () => {
      window.removeEventListener("resize", onResize);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("wheel", onWheel);
    };
  }, [open, close]);

  return (
    <DialogRoot
      open={open}
      modal="trap-focus"
      onOpenChange={(next) => {
        if (!next) {
          void close();
        }
      }}
    >
      <DialogBackdrop
        ref={backdropRef}
        className="fixed inset-0 z-50 bg-black/40 transition-opacity duration-[280ms] ease-ui-out data-closing:pointer-events-none data-closing:opacity-0 motion-reduce:transition-none dark:bg-black/60"
      />
      <DialogPopup
        ref={popupRef}
        style={sizes(demoSize, infoSize)}
        className="fixed inset-0 z-50 m-auto h-fit w-[calc(100vw-1rem)] max-w-4xl overflow-visible outline-none data-closing:pointer-events-none lg:max-w-6xl"
      >
        <div
          ref={sheet}
          className={cn(
            shellFrame,
            "relative flex max-h-[calc(100dvh-1rem)] flex-col overflow-clip text-foreground lg:h-[min(var(--beside),calc(100dvh-1rem))] lg:flex-row lg:gap-1.5",
            theme,
          )}
        >
          <Playground
            entry={entry}
            live={landed}
            infoSize={infoSize}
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
            <CardInfo
              entry={entry}
              fresh={fresh}
              full
              title={DialogTitle}
              description={DialogDescription}
            />
          </Playground>
        </div>
      </DialogPopup>
    </DialogRoot>
  );
}

/** The live demo and the card's own text; everything else lives on the full page. */
function Playground({
  entry,
  live,
  infoSize,
  onThemeToggle,
  actions,
  children,
}: {
  entry: CatalogEntry;
  live: boolean;
  infoSize: { width: number; height: number } | null;
  onThemeToggle: (event: MouseEvent<HTMLButtonElement>) => void;
  /** Link to the full page and close, at the end of the top bar. */
  actions: ReactNode;
  /** The card's text block, shown beside the demo and long enough to read. */
  children: ReactNode;
}) {
  const { slug, variants } = entry;
  const variant = variants[0];
  const language = english;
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

  return (
    <>
      <div data-flight="chrome" className="absolute top-3 right-3 z-30 flex gap-1.5">
        <PlayButton playing={walk.playing} onPlay={walk.play} onStop={walk.stop} />
        <ResetButton run={run} onReset={reset} />
        <ThemeToggle label="Toggle preview theme" onClick={onThemeToggle} />
        {actions}
      </div>
      {/* Tall enough for the demo where the window allows; shrinks when it does not. */}
      <Panel
        data-flight="media"
        className="relative z-10 h-[var(--stage)] min-h-0 overflow-clip lg:h-auto lg:min-w-0 lg:flex-1"
      >
        {/* Fades in late as the surface settles: the card it grows from has no dots. */}
        <div
          data-flight="chrome-late"
          aria-hidden="true"
          className="absolute inset-0 z-0 dot-board"
        />
        <div data-flight="chrome" dir="ltr" className="absolute bottom-3 left-3 z-30">
          <FpsMeter />
        </div>
        <div
          data-flight="media-copy"
          aria-hidden="true"
          inert
          className="pointer-events-none absolute top-0 left-0 z-20"
        />
        <div data-flight="demo" className="absolute inset-0 z-10">
          <FitStage frameClassName="lg:top-6" className="max-w-full">
            <div
              ref={stage}
              dir={languages[language.code].dir}
              lang={language.code}
              data-testid="component-demo"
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
        <PlaybackKeystrokes keystrokes={walk.keystrokes} />
      </Panel>
      {/* Beside the demo, or under it on narrow screens. */}
      <div className="flex shrink-0 flex-col pt-1.5 lg:min-h-0 lg:w-[var(--side)] lg:pt-11">
        <div
          className="relative z-20 flex max-w-full shrink-0 flex-col"
          style={
            infoSize ? { width: infoSize.width, minHeight: infoSize.height } : undefined
          }
        >
          {children}
        </div>
      </div>
    </>
  );
}
