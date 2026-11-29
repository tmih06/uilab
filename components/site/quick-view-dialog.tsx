"use client";

import {
  Dialog,
  DialogBackdrop,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@ui-sdk/react/dialog";
import { ArrowUpRight, X } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Demo } from "@/components/docs/demo";
import type { DemoLocale } from "@/components/docs/demo";
import { ResetButton, Switch } from "@/components/docs/component-preview";
import { locales } from "@/components/docs/locales";
import type { CatalogEntry } from "@/lib/catalog";
import { Link } from "@/lib/navigation";
import { setOverlayHost } from "@/lib/overlay-host";
import { cn } from "@/lib/utils";
import { CardInfo } from "./card-info";
import { FitStage } from "./fit-stage";
import { createMorph } from "./quick-view-morph";
import { ThemeToggle } from "./theme-toggle";

export type QuickViewTarget = {
  entry: CatalogEntry;
  /** The card the preview grows out of and shrinks back into. */
  origin: HTMLElement;
  fresh?: boolean;
  /** The card's text block, so the preview wraps it the same way. */
  infoSize: { width: number; height: number } | null;
  /** Decides the layout: a component taller than wide sits beside its details. */
  demoSize: { width: number; height: number };
  id: number;
};

/** Leaves a dashed outline in the grid while the card is up in the preview. */
function setPlaceholder(card: HTMLElement, empty: boolean) {
  card.parentElement?.toggleAttribute("data-placeholder", empty);
}

/** The measurements the preview's layout classes read. */
function sizes(demoHeight: number, infoWidth: number) {
  const stage = `max(28rem, ${demoHeight + 96}px)`;
  const style: CSSProperties & Record<"--stage" | "--tall" | "--side", string> = {
    "--stage": stage,
    "--tall": `max(28rem, ${demoHeight + 36}px)`,
    // Wide enough for the buttons at the top of the column.
    "--side": `${Math.max(infoWidth, 304)}px`,
  };
  return style;
}

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function QuickViewDialog({ target }: { target: QuickViewTarget }) {
  const { entry, origin, fresh, infoSize, demoSize } = target;
  const tall = demoSize.height > demoSize.width;
  const [open, setOpen] = useState(true);
  const [closing, setClosing] = useState(false);
  // The live demo mounts only once the panel is at rest: demos measure
  // themselves on mount, which goes wrong while they are still being scaled.
  const [landed, setLanded] = useState(reducedMotion);
  const morph = useRef<ReturnType<typeof createMorph> | null>(null);
  const leaving = useRef(false);

  const attach = useCallback(
    (panel: HTMLDivElement | null) => {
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
    setClosing(true);
    if (origin.isConnected && !reducedMotion()) {
      const closed = morph.current?.close();
      // Takes the demo's own popups with it; the thumbnail copy travels back.
      setLanded(false);
      await closed;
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
      <DialogContent
        className={cn(
          "fixed inset-0 z-50 m-auto h-fit w-[calc(100vw-1rem)] max-w-4xl outline-none",
          tall && "lg:max-w-5xl",
        )}
      >
        <div
          ref={attach}
          className={cn(
            "relative flex max-h-[calc(100dvh-1rem)] flex-col overflow-clip rounded-[1.375rem] bg-surface p-1.5 text-foreground",
            tall && "lg:h-[min(var(--tall),calc(100dvh-1rem))] lg:flex-row lg:gap-1.5",
          )}
          style={sizes(demoSize.height, infoSize?.width ?? 0)}
        >
          <Playground
            entry={entry}
            live={landed}
            tall={tall}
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
                  aria-label="Close preview"
                  className="inline-flex size-8 items-center justify-center rounded-full bg-surface-raised text-muted-foreground transition-[color,scale] duration-150 ease-ui-out hover:text-foreground active:scale-[0.97]"
                >
                  <X className="size-4" aria-hidden="true" />
                </DialogClose>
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

/** The live demo above the card's own text, with the controls that tweak it. */
function Playground({
  entry,
  live,
  tall,
  actions,
  children,
}: {
  entry: CatalogEntry;
  tall: boolean;
  live: boolean;
  /** Link to the full page and close, at the end of the top bar. */
  actions: ReactNode;
  children: ReactNode;
}) {
  const { slug, variants, rtl } = entry;
  const [variant, setVariant] = useState(variants[0]);
  const [locale, setLocale] = useState<DemoLocale>("en");
  const [width, setWidth] = useState<(typeof widths)[number]>("Full");
  const [run, setRun] = useState(0);
  // Remounting puts the demo back as it started.
  const reset = () => setRun((n) => n + 1);

  return (
    <>
      <div data-flight="chrome" className="absolute top-3 right-3 z-20 flex gap-1.5">
        <ResetButton run={run} onReset={reset} />
        <ThemeToggle />
        {actions}
      </div>
      {/* Tall enough for the demo where the window allows; shrinks when it does not. */}
      <div
        data-flight="media"
        className={cn(
          "relative h-[var(--stage)] min-h-0 overflow-clip rounded-2xl bg-surface-inset",
          tall && "lg:h-auto lg:min-w-0 lg:flex-1",
        )}
      >
        <div
          data-flight="media-copy"
          aria-hidden="true"
          inert
          className="pointer-events-none absolute top-0 left-0 z-10"
        />
        <div data-flight="demo" className="absolute inset-0">
          <FitStage
            frameClassName={tall ? "lg:top-3" : undefined}
            className={cn(
              "transition-[max-width] duration-300 ease-ui-out motion-reduce:transition-none",
              width === "Phone" ? "max-w-[24rem]" : "max-w-full",
            )}
          >
            <div
              dir={locale === "en" ? "ltr" : "rtl"}
              lang={locale}
              data-testid="component-demo"
              className="flex w-full min-w-0 justify-center"
            >
              {live && (
                <Demo
                  key={`${variant}-${run}`}
                  slug={slug}
                  variant={variant}
                  locale={locale}
                />
              )}
            </div>
          </FitStage>
        </div>
      </div>
      {/* Under the demo, or beside it when the demo is tall. */}
      <div
        className={cn(
          "flex shrink-0 flex-col sm:flex-row sm:items-start",
          tall && "lg:w-[var(--side)] lg:flex-col lg:pt-11",
        )}
      >
        {children}
        <div
          data-flight="chrome"
          className={cn(
            "flex min-w-0 flex-1 flex-wrap content-start gap-1.5 p-2.5 sm:justify-end",
            tall && "lg:flex-none lg:justify-start",
          )}
        >
          {variants.length > 1 && (
            <Switch
              id={`quick-${slug}-variant`}
              label="Variant"
              options={variants}
              value={variant}
              onChange={(next) => {
                setVariant(next);
                reset();
              }}
            />
          )}
          {rtl && (
            <Switch
              id={`quick-${slug}-locale`}
              label="Language"
              options={locales}
              value={locale}
              onChange={(next) => {
                setLocale(next);
                reset();
              }}
              uppercase
            />
          )}
          <Switch
            id={`quick-${slug}-width`}
            label="Width"
            options={[...widths]}
            value={width}
            onChange={setWidth}
          />
        </div>
      </div>
    </>
  );
}
