"use client";

import {
  ArrowCounterClockwise,
  CaretLeft,
  CaretRight,
  Crosshair,
  DotsSixVertical,
} from "@phosphor-icons/react";
import { motion } from "motion/react";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type {
  CSSProperties,
  KeyboardEvent as ReactKeyboardEvent,
  PointerEvent as ReactPointerEvent,
} from "react";
import { getEntry, getNeighbors } from "@/lib/catalog";
import { useRouter } from "@/lib/navigation";
import { Button, IconButton } from "@/components/ui/action-button";
import { Panel, shellFrame } from "@/components/ui/surface";
import { languages } from "@/lib/locales";
import { EASE_OUT } from "@/lib/motion-tokens";
import { fallbackSnippet, parseStoredSnap, playgroundDefaults } from "@/lib/playground";
import type { SheetSnap } from "@/lib/playground";
import {
  DEFAULT_STYLE,
  parseStoredStyle,
  styleVars,
  themeTokensSnippet,
} from "@/lib/playground-style";
import type { PlaygroundStyle } from "@/lib/playground-style";
import { scrolling } from "@/lib/recipes";
import { cn } from "@/lib/utils";
import { FpsMeter } from "./fps-meter";
import { containNavigation } from "./contain-navigation";
import { useInspectOverlay } from "./inspect-overlay";
import { PlaygroundPanel } from "./playground-panel";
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
const MIN_STAGE = 20;
/** Floating panel width plus its end inset and the gap before it. */
const CONTROLS_RESERVED = 376;
/** Stage scroll padding on each side at sm and up. */
const STAGE_PADDING = 40;
/** Collapse slide duration; matches duration-300 on the controls panel. */
const SLIDE_MS = 300;

const CONTROLS_KEY = "uilab:playground-controls";
const STYLE_KEY = "uilab:playground-style";

/**
 * Whether the demo visibly responds to the radius and brand tokens:
 * a token-driven radius class somewhere in the subtree, or any brand
 * class / computed brand colour. Drives the Theme tab's honesty hints.
 */
const normColor = (value: string) => value.replaceAll(/\s+/g, "");

function scanStageResponsiveness(demo: HTMLElement) {
  const radiusClass = /(?:^|\s)rounded-(?:sm|md|lg|xl|2xl)(?:\s|$)/;
  const brandValue = normColor(getComputedStyle(demo).getPropertyValue("--brand"));
  let radius = false;
  let brand = false;
  for (const el of demo.querySelectorAll("*")) {
    const cls = typeof el.className === "string" ? el.className : "";
    if (!radius && radiusClass.test(cls)) {
      radius = true;
    }
    if (!brand) {
      if (cls.includes("brand")) {
        brand = true;
      } else if (brandValue) {
        const cs = getComputedStyle(el);
        if (
          normColor(cs.color) === brandValue ||
          normColor(cs.backgroundColor) === brandValue ||
          normColor(cs.fill) === brandValue
        ) {
          brand = true;
        }
      }
    }
    if (radius && brand) {
      break;
    }
  }
  return { radius, brand };
}

/** Fine-pointer detection for hover surfaces (inspect overlay). */
const subscribeFinePointer = (notify: () => void) => {
  const query = window.matchMedia("(pointer: fine)");
  query.addEventListener("change", notify);
  return () => query.removeEventListener("change", notify);
};
const readFinePointer = () => window.matchMedia("(pointer: fine)").matches;

/** The stored style, read once after hydration. */
const readStyleStored = () => {
  try {
    return window.localStorage.getItem(STYLE_KEY);
  } catch {
    return null;
  }
};

const STAGE_LANDSCAPE_QUERY = "(max-width: 1023px) and (orientation: landscape)";
const subscribeStageLandscape = (notify: () => void) => {
  const query = window.matchMedia(STAGE_LANDSCAPE_QUERY);
  query.addEventListener("change", notify);
  return () => query.removeEventListener("change", notify);
};
const readStageLandscape = () => window.matchMedia(STAGE_LANDSCAPE_QUERY).matches;

/** The stored panel preference, read once after hydration. */
const neverSubscribe = () => () => {};
const readControlsStored = () => {
  try {
    return window.localStorage.getItem(CONTROLS_KEY);
  } catch {
    return null;
  }
};

/**
 * The component playground: an edge-to-edge dotted stage with the controls
 * sitting directly on the canvas at the right, where they can slide away.
 * The stage width is set only by the drag/keyboard separator; the preview
 * theme lives in the Preview tab. Below lg the controls become a normal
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
  const { theme, mode, setMode } = usePreviewTheme();
  const [reduced, setReduced] = useForcedMotion();
  const [stageWidth, setStageWidth] = useState(100);
  // Server and first client render agree on open; a stored closed wins after mount.
  const storedControls = useSyncExternalStore(
    neverSubscribe,
    readControlsStored,
    () => null,
  );
  // The demo's --pg-* vars stay out of SSR/first render so the <html>
  // pre-paint bootstrap values apply from the first frame; once hydrated
  // the inline vars (same values) take over seamlessly.
  const hydrated = useSyncExternalStore(
    neverSubscribe,
    () => true,
    () => false,
  );
  const [controlsOverride, setControlsOverride] = useState<boolean | null>(null);
  const controlsOpen =
    controlsOverride ?? (storedControls !== "closed" && storedControls !== "peek");
  // The dot fade lifts only once the slide finishes, so dots never pop
  // back under the panel's trailing sliver mid-animation. Reduced motion
  // has no slide, so the fade lifts at once there.
  const [maskHeld, setMaskHeld] = useState(false);
  const maskTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  // Phone snaps persist under their own name; the desktop toggle still
  // writes the legacy open/closed values (both parse back the same way).
  const setControlsOpen = (
    next: boolean,
    storedValue: string = next ? "open" : "closed",
  ) => {
    if (maskTimer.current) {
      clearTimeout(maskTimer.current);
    }
    if (!next) {
      setMaskHeld(true);
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      maskTimer.current = setTimeout(() => setMaskHeld(false), reduced ? 0 : SLIDE_MS);
    }
    try {
      window.localStorage.setItem(CONTROLS_KEY, storedValue);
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

  // Phone bottom sheet: below lg the controls dock as a sheet with three
  // snaps (peek = tab row only), persisted directly under the same key as
  // the desktop open/closed preference (legacy values parse back too).
  // Landscape phones dock it as a right side panel instead (see globals.css).
  const [snapOverride, setSnapOverride] = useState<SheetSnap | null>(null);
  const snap: SheetSnap = snapOverride ?? parseStoredSnap(storedControls);
  const landscapePhone = useSyncExternalStore(
    subscribeStageLandscape,
    readStageLandscape,
    () => false,
  );
  const effectiveSnap: SheetSnap = landscapePhone ? "half" : snap;
  const applySnap = (next: SheetSnap) => {
    setSnapOverride(next);
    setControlsOpen(next !== "peek", next);
  };
  const cycleSnap = () =>
    applySnap(
      effectiveSnap === "peek" ? "half" : effectiveSnap === "half" ? "tall" : "peek",
    );
  const sheetRef = useRef<HTMLDivElement>(null);
  const sheetDrag = useRef<{ startY: number; startH: number; moved: number } | null>(
    null,
  );
  const tapHandled = useRef(false);
  const onSheetPointerDown = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const sheet = sheetRef.current;
    if (!sheet) {
      return;
    }
    event.currentTarget.setPointerCapture(event.pointerId);
    sheet.style.transition = "none";
    sheetDrag.current = {
      startY: event.clientY,
      startH: sheet.getBoundingClientRect().height,
      moved: 0,
    };
  };
  const onSheetPointerMove = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const drag = sheetDrag.current;
    const sheet = sheetRef.current;
    if (!drag || !sheet) {
      return;
    }
    const dy = event.clientY - drag.startY;
    drag.moved = Math.max(drag.moved, Math.abs(dy));
    const next = Math.min(window.innerHeight * 0.75, Math.max(60, drag.startH - dy));
    sheet.style.height = `${next}px`;
  };
  const onSheetPointerUp = () => {
    const drag = sheetDrag.current;
    const sheet = sheetRef.current;
    sheetDrag.current = null;
    if (!sheet) {
      return;
    }
    const live = sheet.getBoundingClientRect().height;
    sheet.style.height = "";
    sheet.style.transition = "";
    if (!drag || drag.moved < 6) {
      tapHandled.current = true;
      cycleSnap();
      return;
    }
    const vh = window.innerHeight;
    const snaps: Array<{ snap: SheetSnap; h: number }> = [
      { snap: "peek", h: 60 },
      { snap: "half", h: vh * 0.44 },
      { snap: "tall", h: vh * 0.75 },
    ];
    const nearest = snaps.reduce((best, candidate) =>
      Math.abs(candidate.h - live) < Math.abs(best.h - live) ? candidate : best,
    );
    applySnap(nearest.snap);
  };
  const onSheetKeyDown = (event: ReactKeyboardEvent<HTMLButtonElement>) => {
    if (event.key === "ArrowUp") {
      event.preventDefault();
      applySnap(effectiveSnap === "peek" ? "half" : "tall");
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      applySnap(effectiveSnap === "tall" ? "half" : "peek");
    }
  };
  // The dev feedback toolbar floats bottom-right; on phones it would sit
  // on the sheet, so the page hides its host while a playground is up.
  useEffect(() => {
    document.documentElement.classList.add("pg-phone-route");
    return () => document.documentElement.classList.remove("pg-phone-route");
  }, []);

  // Universal token style for the demo stage; defaults match the site
  // tokens, so a stored choice only ever tunes the demo, never the chrome.
  const storedStyle = useSyncExternalStore(neverSubscribe, readStyleStored, () => null);
  const [styleOverride, setStyleOverride] = useState<PlaygroundStyle | null>(null);
  const style = styleOverride ?? parseStoredStyle(storedStyle);
  const setStyle = (next: PlaygroundStyle) => {
    try {
      window.localStorage.setItem(STYLE_KEY, JSON.stringify(next));
    } catch {
      // Blocked storage keeps the preference for this session only.
    }
    // Keep the pre-paint <html> vars (bootstrap in index.html) in step.
    const rootStyle = document.documentElement.style;
    for (const [name, value] of Object.entries(styleVars(next))) {
      rootStyle.setProperty(name, value);
    }
    setStyleOverride(next);
  };
  const patchStyle = (patch: Partial<PlaygroundStyle>) =>
    setStyle({ ...style, ...patch });
  const [responsive, setResponsive] = useState({ radius: true, brand: true });
  useEffect(() => {
    const demo = stage.current;
    if (!demo) {
      return;
    }
    // Scan once on mount and again after the demo settles (a loading
    // skeleton can be in the subtree for the first frames).
    const measure = () => setResponsive(scanStageResponsiveness(demo));
    const frame = requestAnimationFrame(measure);
    const timer = setTimeout(measure, 700);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
    };
  }, [slug, variant, language.code, run]);

  // Inspect & resize overlay: on by default for fine pointers at lg+,
  // toggled beside the FPS readout or with Alt+I.
  const stagePanel = useRef<HTMLDivElement>(null);
  const [inspectEnabled, setInspectEnabled] = useState(true);
  const finePointer = useSyncExternalStore(
    subscribeFinePointer,
    readFinePointer,
    () => false,
  );
  const inspect = useInspectOverlay({
    panelRef: stagePanel,
    demoRef: stage,
    enabled: inspectEnabled && finePointer,
  });
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!finePointer) {
        return;
      }
      if (
        !event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        event.key.toLowerCase() !== "i"
      ) {
        return;
      }
      const active = document.activeElement;
      if (active?.closest("input, textarea, select, [contenteditable='true']")) {
        return;
      }
      event.preventDefault();
      setInspectEnabled((value) => !value);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [finePointer]);
  const { clearAll: clearInspect } = inspect;
  useEffect(() => {
    const frame = requestAnimationFrame(clearInspect);
    return () => cancelAnimationFrame(frame);
  }, [slug, clearInspect]);
  const layoutTweaks = inspect.tweaks
    .map((tweak) => `${tweak.path} ${tweak.classes.join(" ")}`)
    .join("\n");

  const playground = getPlayground(slug);
  const controls = playground?.controls ?? [];
  const router = useRouter();
  const { prev: prevEntry, next: nextEntry } = getNeighbors(slug);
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
    setStageWidth(100);
    setStyle({ ...DEFAULT_STYLE });
    inspect.clearAll();
    replay();
  };

  const clampStage = (percent: number) =>
    Math.min(100, Math.max(MIN_STAGE, Math.round(percent)));

  // The stage element's live geometry in panel pixels: how far its
  // inline-end edge sits from the panel's, and how wide it currently is.
  // The resize handle rides that edge instead of a frozen offset.
  const [stageGeom, setStageGeom] = useState<{
    insetEnd: number;
    widthPx: number;
  } | null>(null);
  const [stageDragging, setStageDragging] = useState(false);
  useEffect(() => {
    const panel = stagePanel.current;
    const demo = stage.current;
    if (!panel || !demo) {
      return;
    }
    const measure = () => {
      const panelRect = panel.getBoundingClientRect();
      const stageRect = demo.getBoundingClientRect();
      const next = {
        insetEnd: panelRect.right - stageRect.right,
        widthPx: stageRect.width,
      };
      setStageGeom((prev) =>
        prev &&
        Math.abs(prev.insetEnd - next.insetEnd) < 0.5 &&
        Math.abs(prev.widthPx - next.widthPx) < 0.5
          ? prev
          : next,
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(panel);
    observer.observe(demo);
    return () => observer.disconnect();
  }, [stageWidth, controlsOpen, slug, variant, language.code, run]);

  const stageFromPointer = (clientX: number) => {
    const panel = stagePanel.current;
    if (!panel) {
      return;
    }
    const box = panel.getBoundingClientRect();
    const endPadding = controlsOpen ? CONTROLS_RESERVED : STAGE_PADDING;
    const available = box.width - STAGE_PADDING * 2 - (endPadding - STAGE_PADDING);
    if (available <= 0) {
      return;
    }
    // The stage stays centered in the content box, so its inline-end edge
    // sits at contentLeft + available * (1 + pct/100) / 2. Inverting that
    // puts the edge (and the handle riding it) under the cursor 1:1.
    const contentLeft = box.left + STAGE_PADDING;
    setStageWidth(clampStage((((clientX - contentLeft) * 2) / available - 1) * 100));
  };

  const dragTo = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.buttons & 1) {
      stageFromPointer(event.clientX);
    }
  };

  const onHandleKey = (event: ReactKeyboardEvent<HTMLDivElement>) => {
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

  const handleStyle: CSSProperties = {
    insetInlineEnd: stageGeom
      ? Math.max(0, stageGeom.insetEnd - 6)
      : controlsOpen
        ? 370
        : 34,
  };
  const pillStyle: CSSProperties = { insetInlineEnd: controlsOpen ? 374 : 16 };
  const stageValueText = `Stage width ${stageWidth}%${
    stageGeom ? `, ${Math.round(stageGeom.widthPx)}px` : ""
  }`;
  const stageReadout = stageDragging || stageWidth < 100;

  return (
    <div
      ref={container}
      className={cn(
        shellFrame,
        // Below lg the section is exactly the viewport under the top bar:
        // stage on top, bottom-sheet controls docked under it, one flush
        // frame with no nested card chrome.
        "relative flex h-[calc(100dvh-4.75rem)] flex-col gap-1.5 text-foreground max-lg:overflow-hidden max-lg:bg-transparent max-lg:p-0 lg:min-h-[440px]",
        theme,
        className,
      )}
    >
      <Panel
        ref={stagePanel}
        className="relative isolate flex min-h-0 flex-1 overflow-hidden max-lg:rounded-b-none"
        onPointerMove={inspect.onHoverMove}
        onPointerLeave={inspect.onHoverLeave}
      >
        {/* The dot board is its own layer so it can fade out under the
            controls column (pg-dots-fade) while the panel fill stays put. */}
        <div
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute inset-0 dot-board",
            (controlsOpen || maskHeld) && "pg-dots-fade",
          )}
        />
        <div
          className={cn(
            scrolling.y,
            "pg-stage-scroll relative flex min-h-0 min-w-0 flex-1 px-3 pt-6 pb-10 select-none lg:px-10 lg:py-16",
            controlsOpen && "lg:pe-[376px]",
          )}
        >
          <div
            ref={stage}
            dir={languages[language.code].dir}
            lang={language.code}
            data-testid="component-demo"
            data-motion={reduced ? "reduced" : undefined}
            data-entrance={entrance ? undefined : "off"}
            style={
              hydrated
                ? { width: `${stageWidth}%`, ...styleVars(style) }
                : { width: `${stageWidth}%` }
            }
            className="pg-style-scope m-auto flex min-w-0 justify-center select-text"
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
        <div
          dir="ltr"
          className="absolute start-4 bottom-4 z-20 hidden items-center gap-1.5 select-none lg:flex"
        >
          <FpsMeter />
          {/* The overlay needs hover + pointer drags, so coarse pointers
              (touch at lg) get no inert toggle. */}
          {finePointer && (
            <IconButton
              icon={Crosshair}
              label="Inspect and resize"
              tooltip="Inspect and resize (Alt+I)"
              aria-pressed={inspectEnabled}
              variant={inspectEnabled ? "raised" : "quiet"}
              onClick={() => setInspectEnabled((value) => !value)}
            />
          )}
        </div>
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize stage"
          aria-valuemin={MIN_STAGE}
          aria-valuemax={100}
          aria-valuenow={stageWidth}
          aria-valuetext={stageValueText}
          title="Drag to resize stage"
          tabIndex={0}
          style={handleStyle}
          onPointerDown={(event) => {
            startDrag(event);
            setStageDragging(true);
          }}
          onPointerMove={dragTo}
          onPointerUp={() => setStageDragging(false)}
          onPointerCancel={() => setStageDragging(false)}
          onKeyDown={onHandleKey}
          className="pg-stage-handle group absolute inset-y-0 z-20 hidden w-5 cursor-col-resize touch-none items-center justify-center select-none focus-visible:outline-none lg:flex"
        >
          <span
            aria-hidden="true"
            className={cn(
              "pointer-events-none absolute inset-y-0 end-1.5 w-px bg-brand/60 opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100",
              stageReadout && "opacity-100",
            )}
          />
          <span
            aria-hidden="true"
            data-testid="stage-width-readout"
            className={cn(
              "pointer-events-none absolute top-16 right-full mr-2 rounded-full bg-foreground px-2 py-0.5 font-mono text-[10px] leading-tight whitespace-nowrap text-background tabular-nums opacity-0 shadow-[0_2px_8px_rgba(0,0,0,0.18)] transition-opacity group-focus-within:opacity-100 group-hover:opacity-100",
              stageReadout && "opacity-100",
            )}
          >
            {stageGeom
              ? `${Math.round(stageGeom.widthPx)}px · ${stageWidth}%`
              : `${stageWidth}%`}
          </span>
          <span className="flex size-6 items-center justify-center rounded-full bg-surface-raised text-muted-foreground shadow-[0_2px_3px_rgba(0,0,0,0.18)]">
            <DotsSixVertical weight="bold" className="size-3.5" aria-hidden="true" />
          </span>
        </div>
        {inspect.node}
      </Panel>
      <Button
        variant="raised"
        aria-expanded={controlsOpen}
        aria-label={controlsOpen ? "Hide controls" : "Show controls"}
        onClick={() => setControlsOpen(!controlsOpen)}
        style={pillStyle}
        className="pg-controls-toggle absolute top-5 z-40 hidden select-none lg:inline-flex"
      >
        {controlsOpen ? (
          <CaretRight weight="bold" className="size-3.5" aria-hidden="true" />
        ) : (
          <CaretLeft weight="bold" className="size-3.5" aria-hidden="true" />
        )}
        {controlsOpen ? "Hide controls" : "Show controls"}
      </Button>
      <div
        ref={sheetRef}
        data-testid="playground-controls"
        data-snap={effectiveSnap}
        className={cn(
          // Anchored top with a max height: the panel hugs the tallest tab
          // (the tab panels stack in one grid cell) instead of stretching
          // the full section height, and only scrolls inside a tab when the
          // viewport is too short for even the tallest tab. Below lg it is
          // the bottom sheet (snap heights in globals.css) on the inset
          // step; at lg it is transparent on the canvas.
          "pg-controls-panel flex min-h-0 shrink-0 flex-col overflow-hidden rounded-2xl bg-surface-inset transition-[transform,visibility,height] duration-300 ease-ui-out motion-reduce:transition-none max-lg:rounded-b-none lg:absolute lg:end-4 lg:top-4 lg:z-30 lg:max-h-[calc(100%-1.5rem)] lg:w-[344px] lg:rounded-none lg:bg-transparent",
          controlsOpen
            ? "lg:visible lg:translate-x-0"
            : "lg:invisible lg:translate-x-[calc(100%+2rem)] rtl:lg:-translate-x-[calc(100%+2rem)]",
        )}
      >
        <button
          type="button"
          aria-label="Controls panel size"
          aria-expanded={effectiveSnap !== "peek"}
          onPointerDown={onSheetPointerDown}
          onPointerMove={onSheetPointerMove}
          onPointerUp={onSheetPointerUp}
          onKeyDown={onSheetKeyDown}
          onClick={() => {
            if (tapHandled.current) {
              tapHandled.current = false;
              return;
            }
            cycleSnap();
          }}
          className="pg-sheet-handle flex h-6 w-full shrink-0 cursor-grab touch-none items-center justify-center active:cursor-grabbing lg:hidden"
        >
          <span aria-hidden="true" className="h-1 w-9 rounded-full bg-foreground/30" />
        </button>
        {/* No card behind the controls at lg: they sit on the stage canvas
            itself. Each control keeps its own raised fill, which reads
            against the inset canvas in both themes (see the canvas-fill e2e). */}
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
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
            style={style}
            onStylePatch={patchStyle}
            onResetStyle={() => setStyle({ ...DEFAULT_STYLE })}
            themeSnippet={themeTokensSnippet(style)}
            responsive={responsive}
            selection={inspect.selection}
            onSizePatch={inspect.patchSelection}
            onResetElement={inspect.resetSelection}
            layoutTweaks={layoutTweaks}
            onResetOverrides={clearInspect}
            onResetAll={resetAll}
            previousComponent={
              prevEntry
                ? {
                    name: prevEntry.name,
                    onSelect: () => router.push(`/components/${prevEntry.slug}`),
                  }
                : undefined
            }
            nextComponent={
              nextEntry
                ? {
                    name: nextEntry.name,
                    onSelect: () => router.push(`/components/${nextEntry.slug}`),
                  }
                : undefined
            }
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
