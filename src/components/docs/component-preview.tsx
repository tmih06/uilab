"use client";

import { ArrowCounterClockwise, DotsSixVertical } from "@phosphor-icons/react";
import { motion } from "motion/react";
import {
  memo,
  startTransition,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import type {
  CSSProperties,
  KeyboardEvent as ReactKeyboardEvent,
  PointerEvent as ReactPointerEvent,
} from "react";
import { Button } from "@/components/ui/action-button";
import { Panel, shellFrame } from "@/components/ui/surface";
import { getEntry, getNeighbors } from "@/lib/catalog";
import { useHydrated } from "@/lib/component-utils";
import type { ComponentDocs } from "@/lib/docs/types";
import { languages } from "@/lib/locales";
import { EASE_OUT } from "@/lib/motion-tokens";
import { useRouter } from "@/lib/navigation";
import { fallbackSnippet, parseStoredSnap, playgroundDefaults } from "@/lib/playground";
import type {
  PlaygroundProps,
  PlaygroundPropValue,
  PlaygroundValues,
  SheetSnap,
} from "@/lib/playground";
import {
  buildPlaygroundOverrides,
  buildUniversalUsage,
  encodePropValue,
  extractSnapshotValues,
  primaryTargetForDocs,
  resolvePlaygroundControls,
} from "@/lib/playground-schema";
import {
  DEFAULT_STYLE,
  isDefaultStyle,
  parseStoredStyle,
  styleVars,
  themeTokensSnippet,
} from "@/lib/playground-style";
import type { PlaygroundStyle } from "@/lib/playground-style";
import { cn } from "@/lib/utils";
import { CanvasLayersPanel } from "./canvas-layers-panel";
import { CanvasToolbar } from "./canvas-toolbar";
import { FRAME_PRESETS, asElement, clampZoom } from "./canvas-types";
import type { CanvasSurface, CanvasTool, FramePresetId } from "./canvas-types";
import { containNavigation } from "./contain-navigation";
import { FpsMeter } from "./fps-meter";
import { useInspectOverlay } from "./inspect-overlay";
import { publishLivePlayground } from "./live-playground-store";
import { PlaybackKeystrokes } from "./playback-keystrokes";
import { PlayButton } from "./play-button";
import { PlaygroundPanel } from "./playground-panel";
import { getPlayground } from "./playground-registry";
import { PreviewDemo } from "./preview-demo";
import { usePreviewLanguage } from "./preview-language";
import { morphPreview } from "./preview-morph";
import { useForcedMotion, usePreviewTheme } from "./preview-tools";
import { useWalkthrough } from "./use-walkthrough";

const MemoPreviewDemo = memo(PreviewDemo);

const CONTROLS_KEY = "uilab:playground-controls";
const LEFT_PANEL_KEY = "uilab:canvas-layers";
const STYLE_KEY = "uilab:playground-style";

const MIN_FRAME_PX = 240;
const MAX_FRAME_PX = 1440;

/** Tile size for each repeating background pattern, for modulo GPU shift. */
function surfaceTilePx(surface: CanvasSurface): number {
  switch (surface) {
    case "dots":
      return 16;
    case "grid":
      return 24;
    case "checker":
      return 20;
    case "blank":
      return 1;
  }
}

/** First descendant with a real box, looking through display-contents wrappers. */
function firstLayoutBox(root: Element): Element | null {
  for (const child of Array.from(root.children)) {
    if (getComputedStyle(child).display !== "contents") {
      const rect = child.getBoundingClientRect();
      if (rect.width > 2 && rect.height > 2) {
        return child;
      }
    }
    const nested = firstLayoutBox(child);
    if (nested) {
      return nested;
    }
  }
  return null;
}

const subscribeFinePointer = (notify: () => void) => {
  const query = window.matchMedia("(pointer: fine)");
  query.addEventListener("change", notify);
  return () => query.removeEventListener("change", notify);
};
const readFinePointer = () => window.matchMedia("(pointer: fine)").matches;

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

const neverSubscribe = () => () => {};
const readControlsStored = () => {
  try {
    return window.localStorage.getItem(CONTROLS_KEY);
  } catch {
    return null;
  }
};
const readLeftStored = () => {
  try {
    return window.localStorage.getItem(LEFT_PANEL_KEY);
  } catch {
    return null;
  }
};

function isEditableTarget(el: Element | null): boolean {
  return !!el?.closest("input, textarea, select, [contenteditable='true']");
}

const THROTTLED_TRANSIENT_SYNCS = new Set(["keystroke-tracker:value"]);

/**
 * OpenPencil-inspired interactive component canvas workbench.
 * Pan, zoom, and frame edge resizing drive GPU transforms imperatively
 * (zero React re-renders during drag/wheel) so interaction stays 60–120fps.
 */
export function ComponentPreview({
  slug,
  variants,
  docs,
  className,
}: {
  slug: string;
  variants: Array<string>;
  docs?: ComponentDocs;
  className?: string;
}) {
  const entry = getEntry(slug);
  const componentName = entry?.name ?? slug;
  const [variant, setVariant] = useState(variants[0]);
  const variantRef = useRef(variant);
  useEffect(() => {
    variantRef.current = variant;
  }, [variant]);
  const { language, load, reset: resetLanguage } = usePreviewLanguage();
  const [run, setRun] = useState(0);
  const [entrance, setEntrance] = useState(true);
  const stage = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const frameReadoutRef = useRef<HTMLSpanElement>(null);
  const stagePanel = useRef<HTMLDivElement>(null);
  const worldRef = useRef<HTMLDivElement>(null);
  const bgRef = useRef<HTMLDivElement>(null);
  const zoomLabelRef = useRef<HTMLSpanElement>(null);
  const { theme, mode, setMode } = usePreviewTheme();
  const [reduced, setReduced] = useForcedMotion();

  // Canvas state: tool mode, settled zoom, surface, frame viewport, guides.
  const [tool, setTool] = useState<CanvasTool>("interact");
  const [spaceHeld, setSpaceHeld] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [panning, setPanning] = useState(false);
  const [surface, setSurface] = useState<CanvasSurface>("dots");
  const [showRulers, setShowRulers] = useState(false);
  const [showOutlines, setShowOutlines] = useState(false);
  const [showFrameLabel, setShowFrameLabel] = useState(true);
  const [framePreset, setFramePreset] = useState<FramePresetId>("auto");
  const [customFrameWidth, setCustomFrameWidth] = useState<number | null>(null);
  const [frameDragging, setFrameDragging] = useState(false);
  const [frameSize, setFrameSize] = useState<{ w: number; h: number } | null>(null);
  const [layerEditing, setLayerEditing] = useState(false);

  // Imperative viewport state: pan & zoom mutate DOM transforms directly inside rAF.
  const viewRef = useRef({ x: 0, y: 0, zoom: 1 });
  const scaleRef = useRef(1);
  const surfaceRef = useRef<CanvasSurface>(surface);
  useEffect(() => {
    surfaceRef.current = surface;
  }, [surface]);

  const hydrated = useHydrated();
  const finePointer = useSyncExternalStore(
    subscribeFinePointer,
    readFinePointer,
    () => false,
  );

  // Left & Right panel visibility (persisted on desktop).
  const storedControls = useSyncExternalStore(
    neverSubscribe,
    readControlsStored,
    () => null,
  );
  const storedLeft = useSyncExternalStore(neverSubscribe, readLeftStored, () => null);
  const [rightOverride, setRightOverride] = useState<boolean | null>(null);
  const [leftOverride, setLeftOverride] = useState<boolean | null>(null);
  const rightOpen =
    rightOverride ?? (storedControls !== "closed" && storedControls !== "peek");
  const leftOpen = leftOverride ?? storedLeft !== "closed";

  const setRightOpen = useCallback(
    (next: boolean, storedValue: string = next ? "open" : "closed") => {
      try {
        window.localStorage.setItem(CONTROLS_KEY, storedValue);
      } catch {
        // Blocked storage keeps preference for this session.
      }
      if (next) {
        delete document.documentElement.dataset.uilabControls;
      } else {
        document.documentElement.dataset.uilabControls = "closed";
      }
      setRightOverride(next);
    },
    [],
  );

  const setLeftOpen = useCallback((next: boolean) => {
    try {
      window.localStorage.setItem(LEFT_PANEL_KEY, next ? "open" : "closed");
    } catch {
      // Blocked storage keeps preference for this session.
    }
    setLeftOverride(next);
  }, []);

  // Phone bottom sheet snaps (below lg).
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
    setRightOpen(next !== "peek", next);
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

  useEffect(() => {
    document.documentElement.classList.add("pg-phone-route");
    return () => document.documentElement.classList.remove("pg-phone-route");
  }, []);

  // Universal token style for the demo stage.
  const storedStyle = useSyncExternalStore(neverSubscribe, readStyleStored, () => null);
  const [styleOverride, setStyleOverride] = useState<PlaygroundStyle | null>(null);
  const style = styleOverride ?? parseStoredStyle(storedStyle);
  const setStyle = useCallback((next: PlaygroundStyle) => {
    try {
      window.localStorage.setItem(STYLE_KEY, JSON.stringify(next));
    } catch {
      // Blocked storage keeps preference for this session.
    }
    const rootStyle = document.documentElement.style;
    for (const [name, value] of Object.entries(styleVars(next))) {
      rootStyle.setProperty(name, value);
    }
    setStyleOverride(next);
  }, []);
  const styleRef = useRef(style);
  useEffect(() => {
    styleRef.current = style;
  }, [style]);
  const patchStyle = useCallback(
    (patch: Partial<PlaygroundStyle>) => setStyle({ ...styleRef.current, ...patch }),
    [setStyle],
  );
  // Measure the artboard frame's unscaled CSS dimensions on resize only.
  useEffect(() => {
    const el = stage.current;
    if (!el) {
      return;
    }
    const measured = customFrameWidth === null ? (firstLayoutBox(el) ?? el) : el;
    const update = () => {
      const target = customFrameWidth === null ? (firstLayoutBox(el) ?? el) : el;
      const rect = target.getBoundingClientRect();
      const textZoom =
        Number.parseFloat(getComputedStyle(el).getPropertyValue("zoom")) || 1;
      const total = textZoom * (scaleRef.current > 0 ? scaleRef.current : 1);
      const w = Math.round(rect.width / total);
      const h = Math.round(rect.height / total);
      setFrameSize((prev) =>
        prev && Math.abs(prev.w - w) < 2 && Math.abs(prev.h - h) < 2 ? prev : { w, h },
      );
    };
    const raf = requestAnimationFrame(update);
    const observer = new ResizeObserver(update);
    observer.observe(el);
    if (measured !== el) {
      observer.observe(measured);
    }
    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
    };
  }, [slug, variant, language.code, run, framePreset, customFrameWidth]);

  // Inspect & resize overlay (zero-render imperative hover + outer selection hairline).
  const inspect = useInspectOverlay({
    panelRef: stagePanel,
    demoRef: stage,
    inspectMode: tool === "select" && finePointer && !spaceHeld,
    canvasScaleRef: scaleRef,
    rulerZoom: zoom,
    showRulers,
    cleanPreview: layerEditing,
  });

  const {
    clearAll: clearInspect,
    reposition: repositionInspect,
    selectElement: selectInspectElement,
  } = inspect;
  useEffect(() => {
    const frame = requestAnimationFrame(clearInspect);
    return () => cancelAnimationFrame(frame);
  }, [slug, clearInspect]);

  const layoutTweaks = useMemo(
    () =>
      inspect.tweaks
        .map((tweak) => `${tweak.path} ${tweak.classes.join(" ")}`)
        .join("\n"),
    [inspect.tweaks],
  );
  const overrideCount = inspect.tweaks.length;

  // Coalesced imperative GPU transform for canvas world + tiled background.
  const viewRafRef = useRef(0);
  const zoomSyncTimerRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  const paintView = useCallback(() => {
    viewRafRef.current = 0;
    const { x, y, zoom: z } = viewRef.current;
    scaleRef.current = z;
    if (worldRef.current) {
      worldRef.current.style.transform = `translate3d(${x}px, ${y}px, 0) scale(${z})`;
    }
    if (bgRef.current && surfaceRef.current !== "blank") {
      const tile = surfaceTilePx(surfaceRef.current);
      const ox = (((x % tile) + tile) % tile) - tile;
      const oy = (((y % tile) + tile) % tile) - tile;
      bgRef.current.style.transform = `translate3d(${ox}px, ${oy}px, 0)`;
    }
    if (zoomLabelRef.current) {
      zoomLabelRef.current.textContent = `${Math.round(z * 100)}%`;
    }
    repositionInspect();
  }, [repositionInspect]);

  const scheduleViewPaint = useCallback(() => {
    if (!viewRafRef.current) {
      viewRafRef.current = requestAnimationFrame(paintView);
    }
  }, [paintView]);

  useEffect(
    () => () => {
      if (viewRafRef.current) {
        cancelAnimationFrame(viewRafRef.current);
      }
      if (zoomSyncTimerRef.current) {
        clearTimeout(zoomSyncTimerRef.current);
      }
    },
    [],
  );

  const commitZoom = useCallback(
    (nextZoom: number, nextPan?: { x: number; y: number }) => {
      const clamped = clampZoom(nextZoom);
      viewRef.current.zoom = clamped;
      if (nextPan) {
        viewRef.current.x = nextPan.x;
        viewRef.current.y = nextPan.y;
      }
      scheduleViewPaint();
      setZoom(clamped);
    },
    [scheduleViewPaint],
  );

  const playground = getPlayground(slug);
  const controls = useMemo(
    () => resolvePlaygroundControls(docs, playground, slug),
    [docs, playground, slug],
  );
  const primaryTarget = useMemo(() => primaryTargetForDocs(docs), [docs]);
  const router = useRouter();
  const { prev: prevEntry, next: nextEntry } = getNeighbors(slug);
  const [editedValues, setEditedValues] = useState<PlaygroundValues>({});
  const [snapshotValues, setSnapshotValues] = useState<PlaygroundValues>({});
  const [snapshotRaw, setSnapshotRaw] = useState<PlaygroundProps>({});
  const mountedTargetsRef = useRef<Set<string>>(new Set());
  const pendingPropSyncRef = useRef<PlaygroundValues>({});
  const propSyncTimerRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  const lastPropSyncFlushRef = useRef(0);

  useEffect(
    () => () => {
      if (propSyncTimerRef.current) {
        clearTimeout(propSyncTimerRef.current);
      }
    },
    [],
  );

  const values = useMemo(
    () => ({ ...playgroundDefaults(controls), ...snapshotValues, ...editedValues }),
    [controls, snapshotValues, editedValues],
  );
  // Only explicit edits drive the demo; live snapshots feed the inspector so a
  // demo's own localized or derived props are not fed back as overrides.
  const demoValues = useMemo(
    () => ({ ...playgroundDefaults(controls), ...editedValues }),
    [controls, editedValues],
  );
  const touchedKeys = useMemo(() => new Set(Object.keys(editedValues)), [editedValues]);

  const onSnapshot = useCallback(
    (target: string, rawProps: PlaygroundProps, isMount: boolean) => {
      if (isMount) {
        if (mountedTargetsRef.current.has(target)) {
          return;
        }
        mountedTargetsRef.current.add(target);
      }
      const patch = extractSnapshotValues(
        target,
        rawProps,
        controls,
        primaryTarget,
        isMount,
      );
      if (Object.keys(patch).length > 0) {
        setSnapshotValues((prev) => {
          let changed = false;
          const next: PlaygroundValues = { ...prev };
          for (const [k, v] of Object.entries(patch)) {
            if (v !== undefined && !Object.is(prev[k], v)) {
              next[k] = v;
              changed = true;
            }
          }
          return changed ? next : prev;
        });
      }
      if (target === primaryTarget || primaryTarget === "*") {
        setSnapshotRaw((prev) => {
          let changed = false;
          const next = { ...prev };
          for (const [k, v] of Object.entries(rawProps)) {
            if (typeof v !== "function" && !Object.is(prev[k], v)) {
              next[k] = v;
              changed = true;
            }
          }
          return changed ? next : prev;
        });
      }
    },
    [controls, primaryTarget],
  );

  const flushPropSync = useCallback(() => {
    propSyncTimerRef.current = undefined;
    lastPropSyncFlushRef.current = performance.now();
    const updates = pendingPropSyncRef.current;
    pendingPropSyncRef.current = {};
    if (Object.keys(updates).length === 0) {
      return;
    }
    // Transient high-frequency state mirrors into the inspector only. It must
    // never rewrite an explicit user edit while older events are still flushing.
    startTransition(() => {
      setSnapshotValues((prev) => {
        let changed = false;
        const next: PlaygroundValues = { ...prev };
        for (const [k, v] of Object.entries(updates)) {
          if (!Object.is(prev[k], v)) {
            next[k] = v;
            changed = true;
          }
        }
        return changed ? next : prev;
      });
    });
  }, []);

  const onPropChange = useCallback(
    (target: string, propName: string, nextVal: PlaygroundPropValue) => {
      const updates: PlaygroundValues = {};
      for (const control of controls) {
        const binding = control.prop;
        const syncName = binding?.syncName ?? binding?.name;
        if (!binding || syncName !== propName) {
          continue;
        }
        const matchesTarget =
          binding.target === target ||
          (binding.target === "*" && (primaryTarget === target || primaryTarget === "*"));
        if (!matchesTarget) {
          continue;
        }
        const encoded = encodePropValue(nextVal, control);
        if (encoded !== undefined) {
          updates[control.key] = encoded;
        }
      }
      if (Object.keys(updates).length === 0) {
        return;
      }
      if (THROTTLED_TRANSIENT_SYNCS.has(`${slug}:${propName}`)) {
        // A key stream only needs a trailing inspector value; rendering the
        // whole workbench for every keydown starves the overlay animation.
        Object.assign(pendingPropSyncRef.current, updates);
        if (propSyncTimerRef.current) {
          return;
        }
        const elapsed = performance.now() - lastPropSyncFlushRef.current;
        if (elapsed >= 100) {
          flushPropSync();
        } else {
          propSyncTimerRef.current = setTimeout(flushPropSync, 100 - elapsed);
        }
        return;
      }
      setSnapshotValues((prev) => {
        let changed = false;
        const next: PlaygroundValues = { ...prev };
        for (const [k, v] of Object.entries(updates)) {
          if (!Object.is(prev[k], v)) {
            next[k] = v;
            changed = true;
          }
        }
        return changed ? next : prev;
      });
      setEditedValues((prev) => {
        let changed = false;
        const next: PlaygroundValues = { ...prev };
        for (const [k, v] of Object.entries(updates)) {
          if (k in prev && !Object.is(prev[k], v)) {
            next[k] = v;
            changed = true;
          }
        }
        return changed ? next : prev;
      });
    },
    [controls, flushPropSync, primaryTarget, slug],
  );

  const runtimeOverrides = useMemo(() => {
    const base = buildPlaygroundOverrides(slug, docs, controls, values, touchedKeys);
    return base ? { ...base, onSnapshot, onPropChange } : undefined;
  }, [slug, docs, controls, values, touchedKeys, onSnapshot, onPropChange]);

  const universalUsage = useMemo(
    () => buildUniversalUsage(docs, controls, values, touchedKeys),
    [docs, controls, values, touchedKeys],
  );

  const snippet = useMemo(() => {
    if (playground?.usage) {
      try {
        return playground.usage(values, variant);
      } catch {
        // A broken snippet builder falls back to the values object.
      }
    }
    if (universalUsage.hasEdits) {
      return universalUsage.code;
    }
    return fallbackSnippet(controls, values, variant);
  }, [playground, controls, values, variant, universalUsage]);

  const themeSnippet = useMemo(() => themeTokensSnippet(style), [style]);
  const hasCustomUsage = Boolean(playground?.usage) || universalUsage.hasEdits;
  const isCustomTheme = !isDefaultStyle(style);

  useEffect(() => {
    publishLivePlayground({
      slug,
      usage: snippet,
      hasCustomUsage,
      themeTokens: themeSnippet,
      isCustomTheme,
      layoutTweaks,
    });
  }, [slug, snippet, hasCustomUsage, themeSnippet, isCustomTheme, layoutTweaks]);

  useEffect(() => () => publishLivePlayground(undefined), []);

  const replay = useCallback(() => {
    mountedTargetsRef.current.clear();
    setEntrance(true);
    setRun((n) => n + 1);
  }, []);
  const walk = useWalkthrough({ slug, variant, stage, remount: replay });
  const { autoplay, playing, play, stop, forget } = walk;

  const swap = useCallback(
    (change: () => void, keyboard: boolean) =>
      morphPreview(
        stage.current,
        () => {
          forget();
          mountedTargetsRef.current.clear();
          change();
          setEntrance(false);
          setRun((n) => n + 1);
        },
        keyboard,
      ),
    [forget],
  );

  const onVariantChange = useCallback(
    (next: string, keyboard: boolean) => {
      if (next === variantRef.current) {
        return;
      }
      variantRef.current = next;
      setSnapshotValues({});
      setSnapshotRaw({});
      swap(() => setVariant(next), keyboard);
    },
    [swap],
  );
  const onLanguageChange = useCallback(
    (next: string, keyboard: boolean) => {
      if (next !== language.code) {
        void load(next, (change) => swap(change, keyboard));
      }
    },
    [language.code, load, swap],
  );
  const onMotionChange = useCallback(
    (next: boolean) => {
      setReduced(next);
      stop();
    },
    [setReduced, stop],
  );
  const [skeletonReturnVariant, setSkeletonReturnVariant] = useState<string | null>(null);
  const skeletonAvailable = variants.includes("Skeleton");
  const skeletonActive = variant === "Skeleton";
  const onSkeletonChange = useCallback(
    (next: boolean) => {
      if (!skeletonAvailable) {
        return;
      }
      if (next) {
        if (!skeletonActive) {
          setSkeletonReturnVariant(variantRef.current);
          onVariantChange("Skeleton", false);
        }
        return;
      }
      if (skeletonActive) {
        const restore =
          skeletonReturnVariant && skeletonReturnVariant !== "Skeleton"
            ? skeletonReturnVariant
            : variants[0];
        onVariantChange(restore, false);
      }
    },
    [onVariantChange, skeletonActive, skeletonAvailable, skeletonReturnVariant, variants],
  );
  const onControlChange = useCallback(
    (key: string, value: string | number | boolean) =>
      setEditedValues((current) => ({ ...current, [key]: value })),
    [],
  );
  const resetProperties = useCallback(() => {
    setEditedValues({});
    mountedTargetsRef.current.clear();
    setSnapshotValues({});
    setSnapshotRaw({});
    setRun((n) => n + 1);
  }, []);

  // Zoom helpers
  const zoomIn = useCallback(() => commitZoom(viewRef.current.zoom + 0.25), [commitZoom]);
  const zoomOut = useCallback(
    () => commitZoom(viewRef.current.zoom - 0.25),
    [commitZoom],
  );
  const resetView = useCallback(() => commitZoom(1, { x: 0, y: 0 }), [commitZoom]);
  const zoomFit = useCallback(() => {
    const panel = stagePanel.current;
    const demo = stage.current;
    if (!panel || !demo) {
      resetView();
      return;
    }
    const panelRect = panel.getBoundingClientRect();
    const demoRect = demo.getBoundingClientRect();
    const curZoom = viewRef.current.zoom || 1;
    const cssW = demoRect.width / curZoom;
    const cssH = demoRect.height / curZoom;
    if (cssW < 1 || cssH < 1) {
      resetView();
      return;
    }
    const availW = Math.max(200, panelRect.width - 96);
    const availH = Math.max(200, panelRect.height - 140);
    const fit = Math.min(availW / cssW, availH / cssH, 1.5);
    commitZoom(fit, { x: 0, y: 0 });
  }, [commitZoom, resetView]);

  // Ctrl/Cmd + wheel (and trackpad pinch) zooms around cursor with ZERO React re-renders.
  useEffect(() => {
    const panel = stagePanel.current;
    if (!panel) {
      return;
    }
    const onWheel = (event: WheelEvent) => {
      if (!event.ctrlKey && !event.metaKey) {
        return;
      }
      event.preventDefault();
      const prev = viewRef.current;
      const factor = Math.exp(-event.deltaY * 0.004);
      const nextZoom = clampZoom(prev.zoom * factor);
      if (nextZoom === prev.zoom) {
        return;
      }
      const rect = panel.getBoundingClientRect();
      const mx = event.clientX - (rect.left + rect.width / 2);
      const my = event.clientY - (rect.top + rect.height / 2);
      const ratio = nextZoom / prev.zoom;
      viewRef.current = {
        x: mx - (mx - prev.x) * ratio,
        y: my - (my - prev.y) * ratio,
        zoom: nextZoom,
      };
      scheduleViewPaint();
      if (zoomSyncTimerRef.current) {
        clearTimeout(zoomSyncTimerRef.current);
      }
      zoomSyncTimerRef.current = setTimeout(() => setZoom(viewRef.current.zoom), 160);
    };
    panel.addEventListener("wheel", onWheel, { passive: false });
    return () => panel.removeEventListener("wheel", onWheel);
  }, [scheduleViewPaint]);

  // Panning via Hand tool, Space+drag, or middle mouse button (zero React renders during drag).
  const panDragRef = useRef<{
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  } | null>(null);

  const effectiveHand = tool === "hand" || spaceHeld;

  const onCanvasPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    const isMiddle = event.button === 1;
    if (!isMiddle && !(effectiveHand && event.button === 0)) {
      return;
    }
    const el = asElement(event.target);
    if (el?.closest("[data-testid='canvas-toolbar']")) {
      return;
    }
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    setPanning(true);
    if (worldRef.current) {
      worldRef.current.style.willChange = "transform";
    }
    panDragRef.current = {
      startX: event.clientX,
      startY: event.clientY,
      originX: viewRef.current.x,
      originY: viewRef.current.y,
    };
  };

  const onCanvasPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = panDragRef.current;
    if (drag) {
      viewRef.current.x = drag.originX + (event.clientX - drag.startX);
      viewRef.current.y = drag.originY + (event.clientY - drag.startY);
      scheduleViewPaint();
      return;
    }
    inspect.onHoverMove(event);
  };

  const onCanvasPointerUp = () => {
    if (panDragRef.current) {
      panDragRef.current = null;
      setPanning(false);
      if (worldRef.current) {
        worldRef.current.style.willChange = "";
      }
    }
  };

  // Frame edge drag resize: direct DOM width mutation during drag, commit on pointerup.
  const frameDragRef = useRef<{
    startX: number;
    startW: number;
    liveW: number;
    startH: number;
  } | null>(null);
  const onFrameHandleDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    const el = frameRef.current;
    if (!el) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    const rect = el.getBoundingClientRect();
    const z = viewRef.current.zoom || 1;
    const startW = Math.round(rect.width / z);
    const startH = Math.round(rect.height / z);
    frameDragRef.current = {
      startX: event.clientX,
      startW,
      liveW: startW,
      startH,
    };
    setFrameDragging(true);
  };
  const onFrameHandleMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = frameDragRef.current;
    const el = frameRef.current;
    if (!drag || !el) {
      return;
    }
    const z = viewRef.current.zoom || 1;
    const dx = (event.clientX - drag.startX) / z;
    const next = Math.min(
      MAX_FRAME_PX,
      Math.max(MIN_FRAME_PX, Math.round(drag.startW + dx * 2)),
    );
    if (next !== drag.liveW) {
      drag.liveW = next;
      el.style.width = `${next}px`;
      if (frameReadoutRef.current) {
        frameReadoutRef.current.textContent = `${next} × ${drag.startH}`;
      }
      repositionInspect();
    }
  };
  const onFrameHandleUp = () => {
    const drag = frameDragRef.current;
    frameDragRef.current = null;
    setFrameDragging(false);
    if (drag) {
      setCustomFrameWidth(drag.liveW);
    }
  };

  const onFramePresetSelect = useCallback((preset: FramePresetId) => {
    setFramePreset(preset);
    const found = FRAME_PRESETS.find((item) => item.id === preset);
    setCustomFrameWidth(found?.width ?? null);
  }, []);

  // Keyboard shortcuts (OpenPencil / Figma conventions).
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const active = document.activeElement;
      // A window-captured keystroke demo needs every letter for its overlay;
      // driving it must not also steer the canvas.
      if (
        isEditableTarget(active) ||
        active?.closest('[data-testid="component-demo"]') ||
        document.querySelector('[data-testid="component-demo"] [data-keystroke-overlay]')
      ) {
        return;
      }
      if (event.code === "Space" && !event.repeat && !event.metaKey && !event.ctrlKey) {
        if (
          !document.activeElement?.closest("button, a, [role='tab'], [role='menuitem']")
        ) {
          event.preventDefault();
          setSpaceHeld(true);
        }
        return;
      }
      if (
        event.altKey &&
        !event.ctrlKey &&
        !event.metaKey &&
        event.key.toLowerCase() === "i"
      ) {
        event.preventDefault();
        setTool((current) => (current === "select" ? "interact" : "select"));
        return;
      }
      if ((event.metaKey || event.ctrlKey) && event.key === "0") {
        event.preventDefault();
        resetView();
        return;
      }
      if (event.metaKey || event.ctrlKey || event.altKey) {
        return;
      }
      if (event.shiftKey && event.code === "Digit1") {
        event.preventDefault();
        zoomFit();
        return;
      }
      if (event.shiftKey) {
        return;
      }
      const key = event.key.toLowerCase();
      if (key === "i") {
        setTool("interact");
      } else if (key === "v") {
        setTool("select");
      } else if (key === "h") {
        setTool("hand");
      } else if (key === "r") {
        setShowRulers((v) => !v);
      } else if (key === "o") {
        setShowOutlines((v) => !v);
      } else if (key === "p") {
        stop();
      } else if (key === "[") {
        setLeftOpen(!leftOpen);
      } else if (key === "]") {
        setRightOpen(!rightOpen);
      } else if (key === "\\") {
        const anyOpen = leftOpen || rightOpen;
        setLeftOpen(!anyOpen);
        setRightOpen(!anyOpen);
      } else if (key === "=" || key === "+") {
        zoomIn();
      } else if (key === "-") {
        zoomOut();
      }
    };
    const onKeyUp = (event: KeyboardEvent) => {
      if (event.code === "Space") {
        setSpaceHeld(false);
      }
    };
    const onBlur = () => setSpaceHeld(false);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
    };
  }, [
    leftOpen,
    rightOpen,
    setLeftOpen,
    setRightOpen,
    stop,
    resetView,
    zoomFit,
    zoomIn,
    zoomOut,
  ]);

  const resetAll = useCallback(() => {
    setEditedValues({});
    setSnapshotValues({});
    setSnapshotRaw({});
    mountedTargetsRef.current.clear();
    setSkeletonReturnVariant(null);
    variantRef.current = variants[0];
    setVariant(variants[0]);
    resetLanguage();
    setMode("system");
    setReduced(false);
    setStyle({ ...DEFAULT_STYLE });
    setFramePreset("auto");
    setCustomFrameWidth(null);
    setSurface("dots");
    setShowOutlines(false);
    commitZoom(1, { x: 0, y: 0 });
    setTool("interact");
    clearInspect();
    forget();
    replay();
  }, [
    variants,
    resetLanguage,
    setMode,
    setReduced,
    setStyle,
    commitZoom,
    clearInspect,
    forget,
    replay,
  ]);

  const toggleRulers = useCallback(() => setShowRulers((v) => !v), []);
  const toggleOutlines = useCallback(() => setShowOutlines((v) => !v), []);
  const toggleFrameLabel = useCallback(() => setShowFrameLabel((v) => !v), []);
  const toggleLeft = useCallback(() => setLeftOpen(!leftOpen), [leftOpen, setLeftOpen]);
  const toggleRight = useCallback(
    () => setRightOpen(!rightOpen),
    [rightOpen, setRightOpen],
  );
  const clearSelection = useCallback(
    () => selectInspectElement(null),
    [selectInspectElement],
  );
  const selectLayer = useCallback(
    (el: Element | null) => {
      selectInspectElement(el);
      if (el && !rightOpen) {
        setRightOpen(true);
      }
    },
    [selectInspectElement, rightOpen, setRightOpen],
  );

  const previousComponent = useMemo(
    () =>
      prevEntry
        ? {
            name: prevEntry.name,
            onSelect: () => router.push(`/components/${prevEntry.slug}`),
          }
        : undefined,
    [prevEntry, router],
  );
  const nextComponent = useMemo(
    () =>
      nextEntry
        ? {
            name: nextEntry.name,
            onSelect: () => router.push(`/components/${nextEntry.slug}`),
          }
        : undefined,
    [nextEntry, router],
  );

  // Resolved frame width style: Auto always gives a concrete percentage basis (100% up to 896px)
  // so `w-full max-w-*` components expand to their natural design width instead of squishing to min-content.
  const frameStyle: CSSProperties =
    customFrameWidth !== null
      ? { width: `${customFrameWidth}px` }
      : framePreset === "full"
        ? { width: "100%", maxWidth: "1200px" }
        : { width: "100%", maxWidth: "896px" };

  const surfaceClass =
    surface === "dots"
      ? "dot-board"
      : surface === "grid"
        ? "pg-grid-board"
        : surface === "checker"
          ? "pg-checker-board"
          : "";

  const treeVersion = `${slug}:${variant}:${language.code}:${run}`;
  const stageInlineStyle = useMemo(
    () => (hydrated ? { display: "flex", ...styleVars(style) } : undefined),
    [hydrated, style],
  );

  return (
    <div
      className={cn(
        shellFrame,
        "relative flex h-[calc(100dvh-4.75rem)] flex-col gap-1.5 text-foreground max-lg:overflow-hidden max-lg:bg-transparent max-lg:p-0 lg:min-h-[520px] lg:flex-row lg:gap-0",
        className,
      )}
    >
      {/* Left Sidebar: Component Switcher, Variants & Live Layer Tree (desktop lg+) */}
      <Panel
        data-testid="canvas-layers-sidebar"
        aria-hidden={!leftOpen}
        className={cn(
          "hidden min-h-0 shrink-0 flex-col overflow-hidden lg:flex lg:transition-[width,margin-inline-end,opacity,visibility] lg:duration-[240ms] lg:ease-drawer lg:motion-reduce:transition-none",
          leftOpen
            ? "lg:me-1.5 lg:w-[236px]"
            : "lg:pointer-events-none lg:invisible lg:w-0 lg:opacity-0",
        )}
      >
        <CanvasLayersPanel
          name={componentName}
          stageRef={stage}
          treeVersion={treeVersion}
          selectedElement={inspect.selectedElement}
          overriddenElements={inspect.overriddenElements}
          hiddenElements={inspect.hiddenElements}
          onSelectLayer={selectLayer}
          onToggleHidden={inspect.toggleHidden}
          onHoverLayer={inspect.setExternalHover}
          previousComponent={previousComponent}
          nextComponent={nextComponent}
        />
      </Panel>

      {/* Center Interactive Canvas */}
      <Panel
        ref={stagePanel}
        className={cn(
          "pg-canvas-panel relative isolate flex min-h-0 min-w-0 flex-1 overflow-hidden max-lg:rounded-b-none",
          effectiveHand && (panning ? "cursor-grabbing" : "cursor-grab"),
          tool === "select" && !effectiveHand && "cursor-crosshair",
        )}
        onPointerDown={onCanvasPointerDown}
        onPointerMove={onCanvasPointerMove}
        onPointerUp={onCanvasPointerUp}
        onPointerCancel={onCanvasPointerUp}
        onPointerLeave={inspect.onHoverLeave}
        onClickCapture={inspect.onStageClickCapture}
      >
        {/* Oversized tiled surface shifted via GPU translate3d (zero CPU repaint on pan). */}
        {surface !== "blank" && (
          <div
            ref={bgRef}
            aria-hidden="true"
            className={cn("pointer-events-none absolute -inset-12", surfaceClass)}
          />
        )}

        {/* Top-left subtle HUD: FPS meter + active mode badge */}
        <div
          dir="ltr"
          className={cn(
            "pointer-events-none absolute z-20 hidden items-center gap-2 select-none lg:flex",
            showRulers ? "start-8 top-8" : "start-3.5 top-3.5",
          )}
        >
          <FpsMeter />
          {effectiveHand && (
            <span className="rounded-full bg-surface-raised px-2 py-0.5 font-mono text-[10px] text-muted-foreground shadow-sm">
              Hand · drag to pan
            </span>
          )}
          {tool === "select" && !effectiveHand && (
            <span className="rounded-full bg-brand/15 px-2 py-0.5 font-mono text-[10px] text-brand">
              Inspect · click layer to select
            </span>
          )}
        </div>

        {/* Transformed Canvas World (Pan + Zoom driven imperatively via worldRef) */}
        <div className="relative flex min-h-0 min-w-0 flex-1 overflow-hidden p-8 pb-20">
          <div
            ref={worldRef}
            style={{ transformOrigin: "center center" }}
            className={cn(
              "relative m-auto flex w-full max-w-full flex-col items-center",
              effectiveHand && "pointer-events-none select-none",
            )}
          >
            {/* Artboard Frame */}
            <div
              ref={frameRef}
              data-testid="canvas-frame"
              style={frameStyle}
              className="group/frame relative flex flex-col"
            >
              {/* Figma-style artboard header label */}
              {showFrameLabel && (
                <div
                  dir="ltr"
                  className="mb-2 flex items-center justify-between gap-3 px-0.5 select-none"
                >
                  <span
                    className={cn(
                      "truncate font-mono text-[11px] transition-colors",
                      frameDragging
                        ? "text-brand"
                        : "text-muted-foreground/80 group-hover/frame:text-foreground",
                    )}
                  >
                    {componentName}
                    {variants.length > 1 ? ` / ${variant}` : ""}
                  </span>
                  <div className="flex shrink-0 items-center gap-1.5">
                    {frameSize && (
                      <span
                        ref={frameReadoutRef}
                        data-testid="stage-width-readout"
                        className="font-mono text-[10px] text-muted-foreground/75 tabular-nums"
                      >
                        {frameSize.w} × {frameSize.h}
                      </span>
                    )}
                    {customFrameWidth !== null && (
                      <button
                        type="button"
                        onClick={() => onFramePresetSelect("auto")}
                        className="rounded-full bg-tint px-1.5 py-px font-mono text-[10px] text-muted-foreground transition-colors hover:bg-tint-strong hover:text-foreground"
                      >
                        Auto
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Live component mount: artboard frame sits outside .pg-style-scope so theme tokens never alter canvas frame geometry */}
              <div
                className={cn(
                  "relative flex min-w-0 justify-center rounded-2xl",
                  (customFrameWidth !== null || frameDragging) &&
                    "outline-1 outline-offset-4 outline-brand/45 outline-dashed",
                )}
              >
                <div
                  ref={stage}
                  dir={languages[language.code].dir}
                  lang={language.code}
                  data-testid="component-demo"
                  data-motion={reduced ? "reduced" : undefined}
                  data-entrance={entrance ? undefined : "off"}
                  style={stageInlineStyle}
                  className={cn(
                    "pg-style-scope relative flex w-full min-w-0 justify-center select-text",
                    theme,
                    theme && "text-foreground",
                    showOutlines && "pg-outlines",
                  )}
                  onClick={containNavigation}
                >
                  <MemoPreviewDemo
                    key={`${variant}-${language.code}-${run}`}
                    slug={slug}
                    language={language}
                    variant={variant}
                    entrance={entrance}
                    autoplay={autoplay}
                    playground={demoValues}
                    overrides={runtimeOverrides}
                    playgroundStateValues={values}
                    onPlaygroundValueChange={onControlChange}
                  />
                </div>
                <PlaybackKeystrokes keystrokes={walk.keystrokes} />
              </div>

              {/* Right-edge artboard frame resize handle (desktop) */}
              <div
                role="separator"
                aria-orientation="vertical"
                aria-label="Resize frame width"
                title="Drag to resize frame width"
                tabIndex={0}
                onPointerDown={onFrameHandleDown}
                onPointerMove={onFrameHandleMove}
                onPointerUp={onFrameHandleUp}
                onPointerCancel={onFrameHandleUp}
                onDoubleClick={() => onFramePresetSelect("auto")}
                onKeyDown={(event) => {
                  const zoom = scaleRef.current > 0 ? scaleRef.current : 1;
                  const base =
                    customFrameWidth ??
                    (frameRef.current
                      ? Math.round(frameRef.current.getBoundingClientRect().width / zoom)
                      : (frameSize?.w ?? 480));
                  if (event.key === "ArrowRight") {
                    event.preventDefault();
                    setCustomFrameWidth(Math.min(MAX_FRAME_PX, base + 20));
                  } else if (event.key === "ArrowLeft") {
                    event.preventDefault();
                    setCustomFrameWidth(Math.max(MIN_FRAME_PX, base - 20));
                  } else if (event.key === "Home") {
                    event.preventDefault();
                    onFramePresetSelect("auto");
                  }
                }}
                className="group/handle absolute inset-y-6 -end-5 z-20 hidden w-4 cursor-ew-resize touch-none items-center justify-center opacity-0 transition-opacity select-none group-hover/frame:opacity-100 focus-visible:opacity-100 focus-visible:outline-none lg:flex"
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "flex h-9 w-2 items-center justify-center rounded-full bg-surface-raised text-muted-foreground shadow-[0_1px_4px_rgba(0,0,0,0.2)] transition-colors group-hover/handle:bg-brand group-hover/handle:text-brand-foreground",
                    frameDragging && "bg-brand text-brand-foreground",
                  )}
                >
                  <DotsSixVertical weight="bold" className="size-3" />
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Inspect overlay + rulers */}
        {inspect.node}

        <div dir="ltr" className="absolute end-3.5 top-3.5 z-30">
          <PlayButton playing={playing} onPlay={play} onStop={stop} />
        </div>

        {/* Floating Bottom Toolkit Dock */}
        <CanvasToolbar
          tool={tool}
          onToolChange={setTool}
          zoom={zoom}
          zoomLabelRef={zoomLabelRef}
          onZoomChange={commitZoom}
          onZoomIn={zoomIn}
          onZoomOut={zoomOut}
          onZoomFit={zoomFit}
          framePreset={framePreset}
          onFramePresetChange={onFramePresetSelect}
          surface={surface}
          onSurfaceChange={setSurface}
          showRulers={showRulers}
          onToggleRulers={toggleRulers}
          showOutlines={showOutlines}
          onToggleOutlines={toggleOutlines}
          showFrameLabel={showFrameLabel}
          onToggleFrameLabel={toggleFrameLabel}
          onReplay={stop}
          leftOpen={leftOpen}
          onToggleLeft={toggleLeft}
          rightOpen={rightOpen}
          onToggleRight={toggleRight}
          spacePanning={spaceHeld}
        />
      </Panel>

      {/* Right Sidebar Inspector (desktop lg+: flat Panel; below lg: bottom snap sheet) */}
      <div
        ref={sheetRef}
        data-testid="playground-controls"
        data-snap={effectiveSnap}
        className={cn(
          "pg-controls-panel flex min-h-0 shrink-0 flex-col overflow-hidden rounded-2xl bg-surface-inset max-lg:rounded-b-none lg:transition-[width,margin-inline-start,opacity,visibility] lg:duration-[240ms] lg:ease-drawer lg:motion-reduce:transition-none",
          rightOpen
            ? "lg:ms-1.5 lg:w-[320px]"
            : "lg:pointer-events-none lg:invisible lg:w-0 lg:opacity-0",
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
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <PlaygroundPanel
            name={componentName}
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
            style={style}
            onStylePatch={patchStyle}
            skeletonActive={skeletonActive}
            skeletonAvailable={skeletonAvailable}
            onSkeletonChange={onSkeletonChange}
            selection={inspect.selection}
            onSizePatch={inspect.patchSelection}
            onResetElement={inspect.resetSelection}
            onClearSelection={clearSelection}
            onLayerEditingChange={setLayerEditing}
            overrideCount={overrideCount}
            onResetOverrides={clearInspect}
            hasPropertyOverrides={touchedKeys.size > 0}
            onResetProperties={resetProperties}
            snapshotRaw={snapshotRaw}
            onResetAll={resetAll}
            previousComponent={previousComponent}
            nextComponent={nextComponent}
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
