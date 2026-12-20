"use client";

import { ArrowLeft, DotsSixVertical } from "@phosphor-icons/react";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import { Panel, shellFrame } from "@/components/ui/surface";
import { getBoardNeighbors } from "@/lib/boards";
import type { BoardDefinition, BoardFrameMeta } from "@/lib/boards";
import { useHydrated } from "@/lib/component-utils";
import { languages } from "@/lib/locales";
import { useRouter } from "@/lib/navigation";
import { DEFAULT_STYLE, parseStoredStyle, styleVars } from "@/lib/playground-style";
import type { PlaygroundStyle } from "@/lib/playground-style";
import { cn } from "@/lib/utils";
import { CanvasLayersPanel } from "./canvas-layers-panel";
import { CanvasToolbar } from "./canvas-toolbar";
import { FRAME_PRESETS, asElement, clampZoom } from "./canvas-types";
import type { CanvasSurface, CanvasTool, FramePresetId } from "./canvas-types";
import { containNavigation } from "./contain-navigation";
import { FpsMeter } from "./fps-meter";
import { useInspectOverlay } from "./inspect-overlay";
import { PlaygroundPanel } from "./playground-panel";
import { usePreviewLanguage } from "./preview-language";
import { useForcedMotion, usePreviewTheme } from "./preview-tools";

const CONTROLS_KEY = "uilab:playground-controls";
const LEFT_PANEL_KEY = "uilab:canvas-layers";
const STYLE_KEY = "uilab:playground-style";

const MAX_FRAME_PX = 1440;
const DEFAULT_MIN_FRAME_PX = 240;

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

const subscribeFinePointer = (notify: () => void) => {
  const query = window.matchMedia("(pointer: fine)");
  query.addEventListener("change", notify);
  return () => query.removeEventListener("change", notify);
};
const readFinePointer = () => window.matchMedia("(pointer: fine)").matches;

const neverSubscribe = () => () => {};
const readStored = (key: string) => () => {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
};
const readControlsStored = readStored(CONTROLS_KEY);
const readLeftStored = readStored(LEFT_PANEL_KEY);
const readStyleStored = readStored(STYLE_KEY);

function isEditableTarget(el: Element | null): boolean {
  return !!el?.closest("input, textarea, select, [contenteditable='true']");
}

/**
 * Full-screen OpenPencil ground for a design board: a multi-frame infinite
 * canvas (pan/zoom, per-frame resize) framed by the same layers panel,
 * toolbar and inspector as the component workbench. Boards are data — add
 * one in `@/lib/boards` plus its frames in `@/boards`.
 *
 * Pan, zoom and frame drags drive GPU transforms imperatively (zero React
 * re-renders during the gesture) so interaction stays at display rate. The
 * world and background tile layers are promoted for the ground's lifetime —
 * promoting them at first drag would pay their raster cost mid-gesture.
 */
export function BoardGround({ board }: { board: BoardDefinition }) {
  const router = useRouter();
  const { prev: prevBoard, next: nextBoard } = getBoardNeighbors(board.slug);
  const { language, load, reset: resetLanguage } = usePreviewLanguage();
  const { theme, mode, setMode } = usePreviewTheme();
  const [reduced, setReduced] = useForcedMotion();
  const hydrated = useHydrated();

  const stage = useRef<HTMLDivElement>(null);
  const stagePanel = useRef<HTMLDivElement>(null);
  const worldRef = useRef<HTMLDivElement>(null);
  const bgRef = useRef<HTMLDivElement>(null);
  const zoomLabelRef = useRef<HTMLSpanElement>(null);
  const frameEls = useRef(new Map<string, HTMLDivElement>());
  const frameContentEls = useRef(new Map<string, HTMLDivElement>());
  const frameReadouts = useRef(new Map<string, HTMLSpanElement>());
  // Live per-frame drags (resize via edge handle, move via label header):
  // DOM writes during the gesture, React state commits on pointerup only.
  const frameDragRef = useRef<{
    id: string;
    startX: number;
    startW: number;
    liveW: number;
    startH: number;
    raf: number;
  } | null>(null);
  const frameMoveRef = useRef<{
    id: string;
    startX: number;
    startY: number;
    startBX: number;
    startBY: number;
    liveX: number;
    liveY: number;
    raf: number;
  } | null>(null);

  const [tool, setTool] = useState<CanvasTool>("interact");
  const [spaceHeld, setSpaceHeld] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [surface, setSurface] = useState<CanvasSurface>("dots");
  const [showRulers, setShowRulers] = useState(false);
  const [showOutlines, setShowOutlines] = useState(false);
  const [showFrameLabel, setShowFrameLabel] = useState(true);
  const [framePreset, setFramePreset] = useState<FramePresetId>("auto");
  const [layerEditing, setLayerEditing] = useState(false);
  const [draggingFrame, setDraggingFrame] = useState<string | null>(null);
  const [frameSizes, setFrameSizes] = useState<Record<string, { w: number; h: number }>>(
    {},
  );
  const [widths, setWidths] = useState<Record<string, number>>(() =>
    Object.fromEntries(board.frames.map((frame) => [frame.id, frame.width])),
  );
  const [positions, setPositions] = useState<Record<string, { x: number; y: number }>>(
    () =>
      Object.fromEntries(
        board.frames.map((frame) => [frame.id, { x: frame.x, y: frame.y }]),
      ),
  );

  // Imperative viewport state: pan & zoom mutate DOM transforms directly inside rAF.
  const viewRef = useRef({ x: 0, y: 0, zoom: 1 });
  const scaleRef = useRef(1);
  const surfaceRef = useRef<CanvasSurface>(surface);
  useEffect(() => {
    surfaceRef.current = surface;
  }, [surface]);

  const finePointer = useSyncExternalStore(
    subscribeFinePointer,
    readFinePointer,
    () => false,
  );

  // Left & right panel visibility (persisted, shared with the component workbench).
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

  const setRightOpen = useCallback((next: boolean) => {
    try {
      window.localStorage.setItem(CONTROLS_KEY, next ? "open" : "closed");
    } catch {
      // Blocked storage keeps the preference for this session.
    }
    if (next) {
      delete document.documentElement.dataset.uilabControls;
    } else {
      document.documentElement.dataset.uilabControls = "closed";
    }
    setRightOverride(next);
  }, []);

  const setLeftOpen = useCallback((next: boolean) => {
    try {
      window.localStorage.setItem(LEFT_PANEL_KEY, next ? "open" : "closed");
    } catch {
      // Blocked storage keeps the preference for this session.
    }
    setLeftOverride(next);
  }, []);

  // Universal token style for the stage.
  const storedStyle = useSyncExternalStore(neverSubscribe, readStyleStored, () => null);
  const [styleOverride, setStyleOverride] = useState<PlaygroundStyle | null>(null);
  const style = styleOverride ?? parseStoredStyle(storedStyle);
  const setStyle = useCallback((next: PlaygroundStyle) => {
    try {
      window.localStorage.setItem(STYLE_KEY, JSON.stringify(next));
    } catch {
      // Blocked storage keeps the preference for this session.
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

  // Board bounds in unscaled coordinates (frame heights are estimates).
  const bounds = useMemo(() => {
    const minX = Math.min(0, ...board.frames.map((frame) => frame.x));
    const minY = Math.min(0, ...board.frames.map((frame) => frame.y));
    const maxX = Math.max(
      minX + 1,
      ...board.frames.map((frame) => frame.x + frame.width),
    );
    const maxY = Math.max(
      minY + 1,
      ...board.frames.map((frame) => frame.y + frame.height),
    );
    return { minX, minY, width: maxX - minX, height: maxY - minY };
  }, [board.frames]);

  // Measure each frame's unscaled CSS size for its label readout.
  useEffect(() => {
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const id = entry.target.getAttribute("data-frame-content");
        if (!id) {
          continue;
        }
        const w = Math.round(entry.contentRect.width);
        const h = Math.round(entry.contentRect.height);
        // While that frame is being drag-resized, update its readout directly
        // in the DOM: setFrameSizes here would re-render the whole ground
        // (all frames, panels, toolbar) on every observer tick mid-drag.
        if (frameDragRef.current?.id === id) {
          const readout = frameReadouts.current.get(id);
          if (readout) {
            readout.textContent = `${w} × ${h}`;
          }
          continue;
        }
        setFrameSizes((prev) =>
          prev[id] && Math.abs(prev[id].w - w) < 2 && Math.abs(prev[id].h - h) < 2
            ? prev
            : { ...prev, [id]: { w, h } },
        );
      }
    });
    for (const el of frameContentEls.current.values()) {
      observer.observe(el);
    }
    return () => observer.disconnect();
  }, [board.slug, widths]);

  // Inspect overlay (zero-render imperative hover + outer selection hairline).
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
  const overrideCount = inspect.tweaks.length;

  // Coalesced imperative GPU transform for the canvas world + tiled background.
  const viewRafRef = useRef(0);
  const zoomSyncTimerRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  const paintView = useCallback(() => {
    viewRafRef.current = 0;
    const { x, y, zoom: z } = viewRef.current;
    scaleRef.current = z;
    // Snap the rendered offset to whole pixels: a changing fractional part
    // re-rasters the scaled world every frame, a constant one composites.
    const ix = Math.round(x);
    const iy = Math.round(y);
    if (worldRef.current) {
      // The world is anchored at the container centre (left/top 50%) and
      // shifted back by half its own size so pan {0, 0} means centred at
      // any zoom — flex/grid centering both collapse when the unscaled
      // world is larger than the container, which a board usually is.
      worldRef.current.style.transform = `translate3d(calc(${ix}px - 50%), calc(${iy}px - 50%), 0) scale(${z})`;
    }
    if (bgRef.current && surfaceRef.current !== "blank") {
      const tile = surfaceTilePx(surfaceRef.current);
      const ox = (((ix % tile) + tile) % tile) - tile;
      const oy = (((iy % tile) + tile) % tile) - tile;
      bgRef.current.style.transform = `translate3d(${ox}px, ${oy}px, 0)`;
    }
    if (zoomLabelRef.current) {
      const label = `${Math.round(z * 100)}%`;
      if (zoomLabelRef.current.textContent !== label) {
        zoomLabelRef.current.textContent = label;
      }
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
      if (frameDragRef.current?.raf) {
        cancelAnimationFrame(frameDragRef.current.raf);
      }
      if (frameMoveRef.current?.raf) {
        cancelAnimationFrame(frameMoveRef.current.raf);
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
    const cssW = bounds.width;
    const cssH = bounds.height;
    if (cssW < 1 || cssH < 1) {
      resetView();
      return;
    }
    const availW = Math.max(200, panelRect.width - 96);
    const availH = Math.max(200, panelRect.height - 140);
    const fit = Math.min(availW / cssW, availH / cssH, 1.5);
    commitZoom(fit, { x: 0, y: 0 });
  }, [bounds, commitZoom, resetView]);

  // Fit the whole board once on mount.
  const fittedRef = useRef(false);
  useEffect(() => {
    if (fittedRef.current) {
      return;
    }
    fittedRef.current = true;
    const raf = requestAnimationFrame(() => zoomFit());
    return () => cancelAnimationFrame(raf);
  }, [zoomFit]);

  // Ctrl/Cmd + wheel (and trackpad pinch) zooms around the cursor.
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

  // Panning via Hand tool, Space+drag, or middle mouse button.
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
    // Cursor feedback via direct DOM write: a state flip here would
    // re-render the whole ground at drag start.
    event.currentTarget.style.cursor = "grabbing";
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

  const onCanvasPointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (panDragRef.current) {
      panDragRef.current = null;
      event.currentTarget.style.cursor = "";
    }
  };

  // Per-frame edge drag resize: direct DOM width during drag, commit on pointerup.
  const onFrameHandleDown =
    (frame: BoardFrameMeta) => (event: ReactPointerEvent<HTMLDivElement>) => {
      const el = frameEls.current.get(frame.id);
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
        id: frame.id,
        startX: event.clientX,
        startW,
        liveW: startW,
        startH,
        raf: 0,
      };
      setDraggingFrame(frame.id);
    };

  const onFrameHandleMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = frameDragRef.current;
    if (!drag) {
      return;
    }
    const el = frameEls.current.get(drag.id);
    const meta = board.frames.find((frame) => frame.id === drag.id);
    if (!el || !meta) {
      return;
    }
    const z = viewRef.current.zoom || 1;
    const dx = (event.clientX - drag.startX) / z;
    const next = Math.min(
      MAX_FRAME_PX,
      Math.max(meta.minWidth ?? DEFAULT_MIN_FRAME_PX, Math.round(drag.startW + dx * 2)),
    );
    if (next !== drag.liveW) {
      drag.liveW = next;
      // One DOM write batch per animation frame, however many pointermove
      // events fire in between — width writes reflow the frame subtree.
      if (!drag.raf) {
        drag.raf = requestAnimationFrame(() => {
          drag.raf = 0;
          const live = frameDragRef.current;
          if (!live) {
            return;
          }
          const liveEl = frameEls.current.get(live.id);
          if (liveEl) {
            liveEl.style.width = `${live.liveW}px`;
          }
          const readout = frameReadouts.current.get(live.id);
          if (readout) {
            readout.textContent = `${live.liveW} × ${live.startH}`;
          }
          repositionInspect();
        });
      }
    }
  };

  const onFrameHandleUp = () => {
    const drag = frameDragRef.current;
    frameDragRef.current = null;
    setDraggingFrame(null);
    if (drag) {
      if (drag.raf) {
        cancelAnimationFrame(drag.raf);
      }
      const id = drag.id;
      const liveW = drag.liveW;
      const el = frameEls.current.get(id);
      if (el) {
        el.style.width = `${liveW}px`;
      }
      setWidths((prev) => ({ ...prev, [id]: liveW }));
    }
  };

  // Frame move drag: grab the frame's label header to reposition it on the
  // canvas. Same pattern as resize — imperative DOM left/top (one write per
  // rAF) during the gesture, positions state commits on pointerup. In Hand
  // mode the header lets the event through so pan stays grab-anywhere.
  const onFrameHeaderDown =
    (frame: BoardFrameMeta) => (event: ReactPointerEvent<HTMLDivElement>) => {
      if (effectiveHand || event.button !== 0) {
        return;
      }
      const el = frameEls.current.get(frame.id);
      if (!el) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      event.currentTarget.setPointerCapture(event.pointerId);
      const pos = positions[frame.id] ?? { x: frame.x, y: frame.y };
      frameMoveRef.current = {
        id: frame.id,
        startX: event.clientX,
        startY: event.clientY,
        startBX: pos.x,
        startBY: pos.y,
        liveX: pos.x,
        liveY: pos.y,
        raf: 0,
      };
      setDraggingFrame(frame.id);
    };

  const onFrameHeaderMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = frameMoveRef.current;
    if (!drag) {
      return;
    }
    const z = viewRef.current.zoom || 1;
    drag.liveX = drag.startBX + (event.clientX - drag.startX) / z;
    drag.liveY = drag.startBY + (event.clientY - drag.startY) / z;
    if (!drag.raf) {
      drag.raf = requestAnimationFrame(() => {
        drag.raf = 0;
        const live = frameMoveRef.current;
        if (!live) {
          return;
        }
        const liveEl = frameEls.current.get(live.id);
        if (liveEl) {
          liveEl.style.left = `${live.liveX - bounds.minX}px`;
          liveEl.style.top = `${live.liveY - bounds.minY}px`;
        }
        repositionInspect();
      });
    }
  };

  const onFrameHeaderUp = () => {
    const drag = frameMoveRef.current;
    frameMoveRef.current = null;
    setDraggingFrame(null);
    if (drag) {
      if (drag.raf) {
        cancelAnimationFrame(drag.raf);
      }
      const { id, liveX, liveY } = drag;
      const el = frameEls.current.get(id);
      if (el) {
        el.style.left = `${liveX - bounds.minX}px`;
        el.style.top = `${liveY - bounds.minY}px`;
      }
      setPositions((prev) => ({ ...prev, [id]: { x: liveX, y: liveY } }));
    }
  };

  // Toolbar frame preset resizes the frame holding the current selection
  // (or the first frame when nothing is selected).
  const onFramePresetSelect = useCallback(
    (preset: FramePresetId) => {
      setFramePreset(preset);
      const found = FRAME_PRESETS.find((item) => item.id === preset);
      const selectedId = selectedFrameId();
      const target =
        board.frames.find((frame) => frame.id === selectedId) ?? board.frames[0];
      if (!target) {
        return;
      }
      const nextWidth = found?.width ?? target.width;
      setWidths((prev) => ({ ...prev, [target.id]: nextWidth }));
    },
    // selectedFrameId reads inspect state via ref-free closure over inspect.selectedElement
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [board.frames, inspect.selectedElement],
  );

  function selectedFrameId(): string | null {
    return (
      inspect.selectedElement
        ?.closest("[data-board-frame]")
        ?.getAttribute("data-board-frame") ?? null
    );
  }

  const resetBoard = useCallback(() => {
    setWidths(Object.fromEntries(board.frames.map((frame) => [frame.id, frame.width])));
    setPositions(
      Object.fromEntries(
        board.frames.map((frame) => [frame.id, { x: frame.x, y: frame.y }]),
      ),
    );
    resetLanguage();
    setMode("system");
    setReduced(false);
    setStyle({ ...DEFAULT_STYLE });
    setFramePreset("auto");
    setSurface("dots");
    setShowOutlines(false);
    setTool("interact");
    clearInspect();
    zoomFit();
  }, [board.frames, resetLanguage, setMode, setReduced, setStyle, clearInspect, zoomFit]);

  // Keyboard shortcuts (OpenPencil / Figma conventions).
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (isEditableTarget(document.activeElement)) {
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
    resetView,
    zoomFit,
    zoomIn,
    zoomOut,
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

  const onLanguageChange = useCallback(
    (next: string) => {
      void load(next, (change) => change());
    },
    [load],
  );

  const previousBoard = useMemo(
    () =>
      prevBoard
        ? {
            name: prevBoard.name,
            onSelect: () => router.push(`/boards/${prevBoard.slug}`),
          }
        : undefined,
    [prevBoard, router],
  );
  const nextBoardLink = useMemo(
    () =>
      nextBoard
        ? {
            name: nextBoard.name,
            onSelect: () => router.push(`/boards/${nextBoard.slug}`),
          }
        : undefined,
    [nextBoard, router],
  );

  const surfaceClass =
    surface === "dots"
      ? "dot-board"
      : surface === "grid"
        ? "pg-grid-board"
        : surface === "checker"
          ? "pg-checker-board"
          : "";

  const stageStyle = useMemo(
    () =>
      hydrated
        ? {
            width: bounds.width,
            height: bounds.height,
            transformOrigin: "center center" as const,
            ...styleVars(style),
          }
        : {
            width: bounds.width,
            height: bounds.height,
            transformOrigin: "center center" as const,
          },
    [hydrated, bounds, style],
  );

  return (
    <div
      data-testid="board-ground"
      className={cn(
        shellFrame,
        "relative flex h-dvh flex-col gap-1.5 overflow-hidden text-foreground lg:flex-row lg:gap-0",
      )}
    >
      {/* Left sidebar: board switcher & live layer tree (desktop lg+) */}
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
          name={board.name}
          stageRef={stage}
          treeVersion={`board:${board.slug}`}
          selectedElement={inspect.selectedElement}
          overriddenElements={inspect.overriddenElements}
          hiddenElements={inspect.hiddenElements}
          onSelectLayer={selectLayer}
          onToggleHidden={inspect.toggleHidden}
          onHoverLayer={inspect.setExternalHover}
          previousComponent={previousBoard}
          nextComponent={nextBoardLink}
          onSwitchComponent={() => router.push("/boards")}
        />
      </Panel>

      {/* Center canvas ground */}
      <Panel
        ref={stagePanel}
        className={cn(
          "pg-canvas-panel relative isolate flex min-h-0 min-w-0 flex-1 overflow-hidden",
          effectiveHand && "cursor-grab",
          tool === "select" && !effectiveHand && "cursor-crosshair",
        )}
        onPointerDown={onCanvasPointerDown}
        onPointerMove={onCanvasPointerMove}
        onPointerUp={onCanvasPointerUp}
        onPointerCancel={onCanvasPointerUp}
        onPointerLeave={inspect.onHoverLeave}
        onClickCapture={inspect.onStageClickCapture}
      >
        {surface !== "blank" && (
          <div
            ref={bgRef}
            aria-hidden="true"
            // Promoted for the ground's lifetime: the tile shifts every pan
            // frame, and promoting it mid-drag pays a full-panel raster hitch.
            className={cn(
              "pointer-events-none absolute -inset-12 will-change-transform",
              surfaceClass,
            )}
          />
        )}

        {/* Top-left HUD: FPS meter + active mode badge (desktop) */}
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

        {/* Mobile back chip */}
        <a
          href="/boards"
          className="absolute start-3 top-3 z-30 flex h-8 items-center gap-1.5 rounded-full bg-surface-raised px-3 text-xs font-medium shadow-sm lg:hidden"
        >
          <ArrowLeft weight="bold" className="size-3.5" aria-hidden="true" />
          Boards
        </a>

        {/* Transformed canvas world (pan + zoom driven imperatively) */}
        <div className="relative flex min-h-0 min-w-0 flex-1 overflow-hidden">
          <div
            ref={(el) => {
              worldRef.current = el;
              stage.current = el;
            }}
            dir={languages[language.code].dir}
            lang={language.code}
            data-testid="component-demo"
            data-motion={reduced ? "reduced" : undefined}
            style={stageStyle}
            className={cn(
              // Physical left/top (not logical start/end): the camera
              // transform is physical geometry, and the -50% shift in
              // paintView is physical too, so the anchor must be as well.
              "pg-style-scope absolute top-1/2 left-1/2 will-change-transform select-text",
              theme,
              theme && "text-foreground",
              showOutlines && "pg-outlines",
              effectiveHand && "pointer-events-none select-none",
            )}
            onClick={containNavigation}
          >
            {board.frames.map((frame) => {
              const size = frameSizes[frame.id];
              const isDragging = draggingFrame === frame.id;
              return (
                <div
                  key={frame.id}
                  ref={(el) => {
                    if (el) {
                      frameEls.current.set(frame.id, el);
                    } else {
                      frameEls.current.delete(frame.id);
                    }
                  }}
                  data-board-frame={frame.id}
                  data-testid="canvas-frame"
                  className="group/frame absolute"
                  style={{
                    left: (positions[frame.id]?.x ?? frame.x) - bounds.minX,
                    top: (positions[frame.id]?.y ?? frame.y) - bounds.minY,
                    width: widths[frame.id] ?? frame.width,
                  }}
                >
                  {showFrameLabel && (
                    <div
                      dir="ltr"
                      data-inspect=""
                      title="Drag to move frame"
                      onPointerDown={onFrameHeaderDown(frame)}
                      onPointerMove={onFrameHeaderMove}
                      onPointerUp={onFrameHeaderUp}
                      onPointerCancel={onFrameHeaderUp}
                      onClick={(event) => event.stopPropagation()}
                      className={cn(
                        "mb-2 flex touch-none items-center justify-between gap-3 px-0.5 select-none",
                        effectiveHand
                          ? "cursor-grab"
                          : "cursor-grab active:cursor-grabbing",
                      )}
                    >
                      <span
                        className={cn(
                          "truncate font-mono text-[11px] transition-colors",
                          isDragging
                            ? "text-brand"
                            : "text-muted-foreground/80 group-hover/frame:text-foreground",
                        )}
                      >
                        {frame.label}
                        {frame.description ? ` · ${frame.description}` : ""}
                      </span>
                      <span
                        ref={(el) => {
                          if (el) {
                            frameReadouts.current.set(frame.id, el);
                          } else {
                            frameReadouts.current.delete(frame.id);
                          }
                        }}
                        data-testid="stage-width-readout"
                        className="shrink-0 font-mono text-[10px] text-muted-foreground/75 tabular-nums"
                      >
                        {size
                          ? `${size.w} × ${size.h}`
                          : `${widths[frame.id] ?? frame.width}`}
                      </span>
                    </div>
                  )}
                  <div
                    ref={(el) => {
                      if (el) {
                        frameContentEls.current.set(frame.id, el);
                      } else {
                        frameContentEls.current.delete(frame.id);
                      }
                    }}
                    data-frame-content={frame.id}
                    className="relative overflow-hidden rounded-2xl ring-1 ring-foreground/10"
                  >
                    {frame.content}
                  </div>
                  {/* Right-edge frame resize handle */}
                  <div
                    role="separator"
                    aria-orientation="vertical"
                    aria-label={`Resize ${frame.label} width`}
                    title="Drag to resize frame width"
                    tabIndex={0}
                    onPointerDown={onFrameHandleDown(frame)}
                    onPointerMove={onFrameHandleMove}
                    onPointerUp={onFrameHandleUp}
                    onPointerCancel={onFrameHandleUp}
                    onDoubleClick={() =>
                      setWidths((prev) => ({ ...prev, [frame.id]: frame.width }))
                    }
                    onKeyDown={(event) => {
                      const base = widths[frame.id] ?? frame.width;
                      const min = frame.minWidth ?? DEFAULT_MIN_FRAME_PX;
                      if (event.key === "ArrowRight") {
                        event.preventDefault();
                        setWidths((prev) => ({
                          ...prev,
                          [frame.id]: Math.min(MAX_FRAME_PX, base + 20),
                        }));
                      } else if (event.key === "ArrowLeft") {
                        event.preventDefault();
                        setWidths((prev) => ({
                          ...prev,
                          [frame.id]: Math.max(min, base - 20),
                        }));
                      } else if (event.key === "Home") {
                        event.preventDefault();
                        setWidths((prev) => ({ ...prev, [frame.id]: frame.width }));
                      }
                    }}
                    className="group/handle absolute inset-y-6 -end-5 z-20 hidden w-4 cursor-ew-resize touch-none items-center justify-center opacity-0 transition-opacity select-none group-hover/frame:opacity-100 focus-visible:opacity-100 focus-visible:outline-none lg:flex"
                  >
                    <span
                      aria-hidden="true"
                      className={cn(
                        "flex h-9 w-2 items-center justify-center rounded-full bg-surface-raised text-muted-foreground shadow-[0_1px_4px_rgba(0,0,0,0.2)] transition-colors group-hover/handle:bg-brand group-hover/handle:text-brand-foreground",
                        isDragging && "bg-brand text-brand-foreground",
                      )}
                    >
                      <DotsSixVertical weight="bold" className="size-3" />
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {inspect.node}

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
          onReplay={resetBoard}
          leftOpen={leftOpen}
          onToggleLeft={toggleLeft}
          rightOpen={rightOpen}
          onToggleRight={toggleRight}
          spacePanning={spaceHeld}
        />
      </Panel>

      {/* Right inspector: flat panel on desktop, bottom sheet on phones */}
      <div
        data-testid="playground-controls"
        className={cn(
          "pg-controls-panel z-40 flex min-h-0 shrink-0 flex-col overflow-hidden rounded-2xl bg-surface-inset max-lg:absolute max-lg:inset-x-1.5 max-lg:bottom-1.5 max-lg:max-h-[72dvh] lg:ms-1.5 lg:transition-[width,margin-inline-start,opacity,visibility] lg:duration-[240ms] lg:ease-drawer lg:motion-reduce:transition-none",
          rightOpen
            ? "lg:w-[320px]"
            : "max-lg:hidden lg:pointer-events-none lg:invisible lg:w-0 lg:opacity-0",
        )}
      >
        <button
          type="button"
          aria-label="Close controls"
          onClick={() => setRightOpen(false)}
          className="flex h-6 w-full shrink-0 cursor-grab items-center justify-center active:cursor-grabbing lg:hidden"
        >
          <span aria-hidden="true" className="h-1 w-9 rounded-full bg-foreground/30" />
        </button>
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <PlaygroundPanel
            name={board.name}
            controls={[]}
            values={{}}
            onControlChange={() => {}}
            variants={[board.name]}
            variant={board.name}
            onVariantChange={() => {}}
            languageCode={language.code}
            onLanguageChange={(next) => onLanguageChange(next)}
            themeMode={mode}
            onThemeModeChange={setMode}
            reduced={reduced}
            onMotionChange={setReduced}
            style={style}
            onStylePatch={patchStyle}
            skeletonActive={false}
            skeletonAvailable={false}
            onSkeletonChange={() => {}}
            selection={inspect.selection}
            onSizePatch={inspect.patchSelection}
            onResetElement={inspect.resetSelection}
            onClearSelection={clearSelection}
            onLayerEditingChange={setLayerEditing}
            overrideCount={overrideCount}
            onResetOverrides={clearInspect}
            onResetAll={resetBoard}
            onSwitchComponent={() => router.push("/boards")}
            previousComponent={previousBoard}
            nextComponent={nextBoardLink}
          />
        </div>
      </div>
    </div>
  );
}
