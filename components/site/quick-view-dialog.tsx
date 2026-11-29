"use client";

import {
  Dialog,
  DialogBackdrop,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@ui-sdk/react/dialog";
import { X } from "@phosphor-icons/react";
import { ArrowUpRight } from "lucide-react";
import type { CSSProperties, MouseEvent, ReactNode, Ref } from "react";
import { useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";
import type { DemoLocale } from "@/components/docs/demo";
import { PreviewDemo } from "@/components/docs/preview-demo";
import {
  choices,
  languages,
  motions,
  ResetButton,
} from "@/components/docs/component-preview";
import { CopySetup } from "@/components/docs/copy-setup";
import { FpsMeter } from "@/components/docs/fps-meter";
import { morphPreview } from "@/components/docs/preview-morph";
import { useForcedMotion, usePreviewTheme } from "@/components/docs/preview-tools";
import { IconButton } from "@/components/ui/action-button";
import { Segmented } from "@/components/ui/segmented-control";
import { shellFrame } from "@/components/ui/surface";
import type { CatalogEntry } from "@/lib/catalog";
import { Link } from "@/lib/navigation";
import { setOverlayHost } from "@/lib/overlay-host";
import { cn } from "@/lib/utils";
import { CardInfo } from "./card-info";
import { FitStage } from "./fit-stage";
import { CLOSE_MS, createMorph } from "./quick-view-morph";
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
    "--beside": `max(40rem, ${demoHeight + 36}px)`,
    // Wide enough for the buttons at the top of the column.
    "--side": `${Math.max(infoWidth, 304)}px`,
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

  // Only an unmount while still open has a placeholder to clear. A closed dialog
  // stays mounted until the next one replaces it, which may own this card by then.
  useEffect(
    () => () => {
      if (!leaving.current) {
        setPlaceholder(origin, false);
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
    // Moved out before the dialog goes, or it would be hidden along with it.
    setOverlayHost(null);
    setOpen(false);
  };

  return (
    <Dialog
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
      <DialogContent className="fixed inset-0 z-50 m-auto h-fit w-[calc(100vw-1rem)] max-w-4xl outline-none lg:max-w-6xl">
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
                <Link
                  href={`/components/${entry.slug}`}
                  className="inline-flex h-8 items-center gap-1 rounded-full bg-surface-raised px-3 text-[0.8125rem] font-medium"
                >
                  <span className="max-sm:sr-only">Open full page</span>
                  <ArrowUpRight className="size-3.5" aria-hidden="true" />
                </Link>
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
      </DialogContent>
    </Dialog>
  );
}

const widths = ["Full", "Phone"] as const;

/** A control under its name; the name shows only in the side column. */
function Control({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-1">
      {/* The radio group already carries this as its accessible name. */}
      <span aria-hidden="true" className="text-xs text-muted-foreground max-lg:hidden">
        {label}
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
  const { slug, variants, rtl } = entry;
  const [variant, setVariant] = useState(variants[0]);
  const [locale, setLocale] = useState<DemoLocale>("en");
  const [width, setWidth] = useState<(typeof widths)[number]>("Full");
  const [run, setRun] = useState(0);
  // The demo arrives by the card's morph, so it starts without an entrance.
  const [entrance, setEntrance] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  // Remounting puts the demo back as it started, entrance included.
  const reset = () => {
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

  useImperativeHandle(ref, () => ({
    restore() {
      const replaced = variant !== variants[0] || locale !== "en";
      if (!replaced && width === "Full") {
        return;
      }
      morphPreview(
        stage.current,
        () => {
          setWidth("Full");
          if (replaced) {
            setVariant(variants[0]);
            setLocale("en");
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
        <ResetButton run={run} onReset={reset} />
        <ThemeToggle label="Toggle preview theme" onClick={onThemeToggle} />
        {actions}
      </div>
      {/* Tall enough for the demo where the window allows; shrinks when it does not. */}
      <div
        data-flight="media"
        className="relative h-[var(--stage)] min-h-0 overflow-clip rounded-2xl bg-surface-inset lg:h-auto lg:min-w-0 lg:flex-1"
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
              dir={locale === "en" ? "ltr" : "rtl"}
              lang={locale}
              data-testid="component-demo"
              data-motion={reduced ? "reduced" : undefined}
              data-entrance={entrance ? undefined : "off"}
              className="flex w-full min-w-0 justify-center"
            >
              {live && (
                <PreviewDemo
                  key={`${variant}-${run}`}
                  slug={slug}
                  variant={variant}
                  locale={locale}
                  entrance={entrance}
                />
              )}
            </div>
          </FitStage>
        </div>
      </div>
      {/* Beside the demo, or under it on narrow screens. */}
      <div className="flex shrink-0 flex-col sm:flex-row sm:items-start lg:min-h-0 lg:w-[var(--side)] lg:flex-col lg:pt-11">
        {children}
        <div
          data-flight="chrome"
          className="flex min-w-0 flex-1 flex-wrap content-start gap-1.5 p-2.5 sm:justify-end lg:min-h-0 lg:flex-initial lg:justify-start lg:gap-3 lg:overflow-y-auto lg:px-3"
        >
          {variants.length > 1 && (
            <Control label="Variant">
              <Segmented
                label="Variant"
                options={choices(variants)}
                value={variant}
                onValueChange={(next, { keyboard }) =>
                  swap(() => setVariant(next), keyboard)
                }
              />
            </Control>
          )}
          {rtl && (
            <Control label="Language">
              <Segmented
                label="Language"
                options={languages}
                value={locale}
                onValueChange={(next, { keyboard }) =>
                  swap(() => setLocale(next), keyboard)
                }
              />
            </Control>
          )}
          <Control label="Width">
            <Segmented
              label="Width"
              options={choices(widths)}
              value={width}
              onValueChange={(next, { keyboard }) =>
                morphPreview(stage.current, () => setWidth(next), keyboard)
              }
            />
          </Control>
          <Control label="Motion">
            <Segmented
              label="Motion"
              options={choices(motions)}
              value={reduced ? "Reduced" : "System"}
              onValueChange={(next) => {
                onReducedChange(next === "Reduced");
                reset();
              }}
            />
          </Control>
          <div className="w-full">
            <CopySetup slug={slug} />
          </div>
        </div>
      </div>
    </>
  );
}
