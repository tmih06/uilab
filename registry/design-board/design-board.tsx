// uilab (https://uilab.tmih06.com) · MIT License
// Copyright (c) 2026 TUFFUI contributors
// Copyright (c) 2026 tmih06
"use client";

import { useLabels } from "@/components/ui/i18n";
import {
  ArrowsOutSimple,
  FrameCorners,
  GridFour,
  List,
  Minus,
  Plus,
} from "@phosphor-icons/react";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import type {
  KeyboardEvent as ReactKeyboardEvent,
  PointerEvent as ReactPointerEvent,
} from "react";
import { Button, IconButton, Pressable } from "@/components/ui/action-button";
import { EmptyState } from "@/components/ui/empty-state";
import { fieldClasses } from "@/components/ui/field";
import { ListRow } from "@/components/ui/list-row";
import {
  Skeleton,
  SkeletonGroup,
  SkeletonScaffold,
} from "@/components/ui/loading-skeleton";
import { entrance, floating, radius, scrolling, textSize } from "@/lib/recipes";
import { cn } from "@/lib/utils";

export type DesignBoardFrame = {
  id: string;
  /** Artboard name shown above it and in the layer list. */
  title: string;
  /** Board-space position and width, in CSS pixels at 100% zoom. Height follows content. */
  x: number;
  y: number;
  width: number;
  /** Narrowest width the resize handle accepts. */
  minWidth?: number;
  /** Layer grouping shown in the inspector. */
  kind?: "screen" | "component" | "system";
  description?: string;
  /** The composed design artifact. It is presentational inside the board. */
  content: React.ReactNode;
  /** Locked frames can be selected and inspected, but not moved or resized. */
  locked?: boolean;
};

export type DesignBoardRect = Pick<DesignBoardFrame, "x" | "y" | "width">;

export type DesignBoardSkeletonOptions = {
  /** Number of artboard placeholders before the real cardinality is known. */
  count?: number;
};

export type DesignBoardLabels = {
  loading: string;
  canvas: string;
  instructions: string;
  layers: string;
  inspector: string;
  emptyTitle: string;
  emptyDescription: string;
  selectFrame: (title: string) => string;
  resizeFrame: (title: string) => string;
  zoomIn: string;
  zoomOut: string;
  fitView: string;
  x: string;
  y: string;
  width: string;
  autoHeight: string;
  noSelection: string;
  noSelectionDescription: string;
  locked: string;
  kind: (kind: NonNullable<DesignBoardFrame["kind"]>) => string;
};

const defaultLabels: DesignBoardLabels = {
  loading: "Loading design board",
  canvas: "Design board canvas",
  instructions:
    "Select an artboard, then use arrow keys to move it. Hold Shift for larger steps. Scroll to pan, hold Space and drag to pan, and use plus, minus, zero, or Shift+1 for zoom.",
  layers: "Layers",
  inspector: "Inspector",
  emptyTitle: "No artboards yet",
  emptyDescription: "Pass frames with composed components to fill the board.",
  selectFrame: (title) => `Select ${title}`,
  resizeFrame: (title) => `Resize ${title}`,
  zoomIn: "Zoom in",
  zoomOut: "Zoom out",
  fitView: "Fit board to view",
  x: "X",
  y: "Y",
  width: "Width",
  autoHeight: "Auto height",
  noSelection: "Nothing selected",
  noSelectionDescription: "Choose an artboard on the canvas or in Layers.",
  locked: "Locked",
  kind: (kind) =>
    kind === "screen" ? "Screen" : kind === "component" ? "Component" : "System",
};

const MIN_ZOOM = 0.2;
const MAX_ZOOM = 1.6;

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

const isElement = (target: EventTarget): target is Element => "closest" in target;

const rectOf = (frame: DesignBoardFrame): DesignBoardRect => ({
  x: frame.x,
  y: frame.y,
  width: frame.width,
});

/** Snap a moving rect to another rect's edges or centers, independently on x and y. */
export function snapBoardRect(
  moving: DesignBoardRect,
  others: Array<DesignBoardRect>,
  threshold = 8,
) {
  const snapAxis = (
    start: number,
    size: number,
    candidates: Array<{ start: number; size: number }>,
  ) => {
    const own = [start, start + size / 2, start + size];
    let best: { delta: number; target: number } | null = null;
    for (const candidate of candidates) {
      const theirs = [
        candidate.start,
        candidate.start + candidate.size / 2,
        candidate.start + candidate.size,
      ];
      for (const value of own) {
        for (const target of theirs) {
          const delta = target - value;
          if (
            Math.abs(delta) <= threshold &&
            (!best || Math.abs(delta) < Math.abs(best.delta))
          ) {
            best = { delta, target };
          }
        }
      }
    }
    return best;
  };

  const x = snapAxis(
    moving.x,
    moving.width,
    others.map((rect) => ({ start: rect.x, size: rect.width })),
  );
  // Height is content-driven, so vertical snapping compares top edges and a
  // conservative 320px rhythm instead of measuring a live DOM node.
  const verticalOthers = others.map((rect) => ({ start: rect.y, size: 320 }));
  const y = snapAxis(moving.y, 320, verticalOthers);

  return {
    rect: {
      ...moving,
      x: x ? moving.x + x.delta : moving.x,
      y: y ? moving.y + y.delta : moving.y,
    },
    xGuide: x?.target,
    yGuide: y?.target,
  };
}

export type DesignBoardProps = {
  /** Pass null while the board data is loading. */
  frames: Array<DesignBoardFrame> | null;
  /** Force the skeleton while refetching, even when stale frames are available. */
  loading?: boolean;
  skeleton?: DesignBoardSkeletonOptions;
  selectedId?: string | null;
  defaultSelectedId?: string | null;
  onSelectedIdChange?: (id: string | null) => void;
  /** Called after a frame is moved or resized, with a copy carrying the new geometry. */
  onFrameChange?: (frame: DesignBoardFrame) => void;
  labels?: Partial<DesignBoardLabels>;
  className?: string;
};

export function DesignBoard({
  frames,
  loading = false,
  skeleton,
  ...props
}: DesignBoardProps) {
  const labels = useLabels("design-board", defaultLabels, props.labels);
  if (loading || frames === null) {
    if (frames !== null) {
      return (
        <SkeletonScaffold label={labels.loading}>
          <DesignBoardLoaded {...props} frames={frames} />
        </SkeletonScaffold>
      );
    }
    return <DesignBoardSkeleton {...props} frames={frames} skeleton={skeleton} />;
  }
  return <DesignBoardLoaded {...props} frames={frames} />;
}

function BoardCanvas({
  className,
  innerClassName,
  children,
}: {
  className?: string;
  innerClassName?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("@container w-full", entrance, className)}>
      <div
        className={cn(
          "relative h-[calc(100dvh-11rem)] min-h-60 w-full overflow-hidden bg-surface @sm:h-[calc(100dvh-6rem)] @sm:min-h-[32rem]",
          innerClassName,
        )}
      >
        {children}
      </div>
    </div>
  );
}

function DesignBoardSkeleton({
  frames,
  skeleton,
  labels: labelOverrides,
  className,
}: Omit<DesignBoardProps, "loading">) {
  const labels = useLabels("design-board", defaultLabels, labelOverrides);
  const count = skeleton?.count ?? frames?.length ?? 3;
  return (
    <BoardCanvas className={className}>
      <SkeletonGroup label={labels.loading} className="absolute inset-0">
        {Array.from({ length: count }, (_, index) => (
          <div
            key={index}
            className="absolute"
            style={{
              left: `${7 + index * 27}%`,
              top: `${12 + index * 9}%`,
              width: index === 0 ? "46%" : "24%",
            }}
          >
            <Skeleton className="mb-2 h-3 w-28" />
            <Skeleton
              className={cn("w-full", radius.panel)}
              style={{
                height: `${15 - index * 2}rem`,
                animationDelay: `${index * 90}ms`,
              }}
            />
          </div>
        ))}
      </SkeletonGroup>
    </BoardCanvas>
  );
}

type Camera = { x: number; y: number; zoom: number };
type DragState = {
  id: string;
  pointerId: number;
  startClientX: number;
  startClientY: number;
  origin: DesignBoardRect;
  current: DesignBoardRect;
};
type ResizeState = DragState & { minWidth: number };

function DesignBoardLoaded({
  frames,
  selectedId: selectedIdProp,
  defaultSelectedId = null,
  onSelectedIdChange,
  onFrameChange,
  labels: labelOverrides,
  className,
}: Omit<DesignBoardProps, "loading" | "skeleton"> & {
  frames: Array<DesignBoardFrame>;
}) {
  const labels = useLabels("design-board", defaultLabels, labelOverrides);
  const viewportRef = useRef<HTMLDivElement>(null);
  const worldRef = useRef<HTMLDivElement>(null);
  const zoomLabelRef = useRef<HTMLSpanElement>(null);
  const xGuideRef = useRef<HTMLDivElement>(null);
  const yGuideRef = useRef<HTMLDivElement>(null);
  const frameRefs = useRef(new Map<string, HTMLDivElement>());
  const cameraRef = useRef<Camera>({ x: 48, y: 40, zoom: 0.62 });
  const dragRef = useRef<DragState | null>(null);
  const resizeRef = useRef<ResizeState | null>(null);
  const panRef = useRef<{
    pointerId: number;
    startClientX: number;
    startClientY: number;
    originX: number;
    originY: number;
  } | null>(null);

  const [positions, setPositions] = useState<Record<string, DesignBoardRect>>({});
  const instructionsId = useId();
  const [innerSelectedId, setInnerSelectedId] = useState<string | null>(
    defaultSelectedId,
  );
  const [panning, setPanning] = useState(false);
  const [spaceHeld, setSpaceHeld] = useState(false);
  const [compactLayersOpen, setCompactLayersOpen] = useState(false);
  const pointerInsideRef = useRef(false);
  const selectedId = selectedIdProp !== undefined ? selectedIdProp : innerSelectedId;

  const boardFrames = useMemo(
    () =>
      frames.map((frame) => ({
        ...frame,
        ...(positions[frame.id] ?? rectOf(frame)),
      })),
    [frames, positions],
  );
  const layoutRef = useRef(new Map<string, DesignBoardRect>());
  useEffect(() => {
    layoutRef.current = new Map(boardFrames.map((frame) => [frame.id, rectOf(frame)]));
  }, [boardFrames]);

  const selectedFrame = boardFrames.find((frame) => frame.id === selectedId) ?? null;

  const applyCamera = useCallback((camera: Camera) => {
    const next = {
      ...camera,
      zoom: clamp(camera.zoom, MIN_ZOOM, MAX_ZOOM),
    };
    cameraRef.current = next;
    if (worldRef.current) {
      worldRef.current.style.transform = `translate3d(${next.x}px, ${next.y}px, 0) scale(${next.zoom})`;
    }
    if (zoomLabelRef.current) {
      zoomLabelRef.current.textContent = `${Math.round(next.zoom * 100)}%`;
    }
    for (const node of frameRefs.current.values()) {
      const label = node.querySelector<HTMLElement>("[data-frame-label]");
      if (label) {
        label.style.transform = `scale(${1 / next.zoom})`;
      }
      const artboard = node.querySelector<HTMLElement>("[data-board-artboard]");
      if (artboard) {
        const selected = artboard.hasAttribute("data-selected");
        artboard.style.outlineWidth = `${(selected ? 2 : 1) / next.zoom}px`;
      }
      const handle = node.querySelector<HTMLElement>("[data-resize-handle]");
      if (handle) {
        handle.style.transform = `scale(${1 / next.zoom})`;
      }
      const hit = node.querySelector<HTMLElement>("[data-resize-hit]");
      if (hit) {
        hit.style.width = `${20 / next.zoom}px`;
        hit.style.insetInlineEnd = `${-10 / next.zoom}px`;
      }
    }
  }, []);

  const screenToLocalScale = useCallback(() => {
    const viewport = viewportRef.current;
    if (!viewport) {
      return 1;
    }
    const width = viewport.getBoundingClientRect().width;
    return width > 0 ? viewport.clientWidth / width : 1;
  }, []);

  const zoomAt = useCallback(
    (factor: number, clientX?: number, clientY?: number) => {
      const viewport = viewportRef.current;
      const camera = cameraRef.current;
      if (!viewport) {
        applyCamera({ ...camera, zoom: camera.zoom * factor });
        return;
      }
      const bounds = viewport.getBoundingClientRect();
      const scale = screenToLocalScale();
      const px =
        clientX === undefined
          ? viewport.clientWidth / 2
          : (clientX - bounds.left) * scale;
      const py =
        clientY === undefined
          ? viewport.clientHeight / 2
          : (clientY - bounds.top) * scale;
      const zoom = clamp(camera.zoom * factor, MIN_ZOOM, MAX_ZOOM);
      const worldX = (px - camera.x) / camera.zoom;
      const worldY = (py - camera.y) / camera.zoom;
      applyCamera({ x: px - worldX * zoom, y: py - worldY * zoom, zoom });
    },
    [applyCamera, screenToLocalScale],
  );

  const fitBounds = useCallback(
    (framesToFit: Array<DesignBoardFrame>, mode: "all" | "width" = "all") => {
      const viewport = viewportRef.current;
      if (!viewport || framesToFit.length === 0) {
        return;
      }
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      for (const frame of framesToFit) {
        const node = frameRefs.current.get(frame.id);
        const height =
          node?.querySelector<HTMLElement>("[data-board-artboard]")?.offsetHeight ?? 360;
        minX = Math.min(minX, frame.x);
        minY = Math.min(minY, frame.y);
        maxX = Math.max(maxX, frame.x + frame.width);
        maxY = Math.max(maxY, frame.y + height + 36);
      }
      const width = Math.max(maxX - minX, 1);
      const height = Math.max(maxY - minY, 1);
      const paddingX = 36;
      const paddingTop = 36;
      const paddingBottom = 36;
      const widthZoom = (viewport.clientWidth - paddingX * 2) / width;
      const heightZoom = (viewport.clientHeight - paddingTop - paddingBottom) / height;
      const zoom = clamp(
        mode === "width" ? widthZoom : Math.min(widthZoom, heightZoom),
        MIN_ZOOM,
        1,
      );
      applyCamera({
        zoom,
        x: (viewport.clientWidth - width * zoom) / 2 - minX * zoom,
        y:
          mode === "width"
            ? paddingTop - minY * zoom
            : paddingTop +
              (viewport.clientHeight - paddingTop - paddingBottom - height * zoom) / 2 -
              minY * zoom,
      });
    },
    [applyCamera],
  );

  const fitView = useCallback(() => {
    fitBounds(boardFrames);
  }, [boardFrames, fitBounds]);

  const initialFitRef = useRef<() => void>(() => {});
  useEffect(() => {
    initialFitRef.current = () => {
      const firstFrame = boardFrames[0];
      if (firstFrame) {
        fitBounds([firstFrame], "width");
      }
    };
  }, [boardFrames, fitBounds]);
  useEffect(() => {
    const frame = requestAnimationFrame(() => initialFitRef.current());
    return () => cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    applyCamera(cameraRef.current);
  }, [applyCamera, boardFrames, selectedId]);

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) {
      return;
    }
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      event.stopPropagation();
      if (event.ctrlKey || event.metaKey) {
        zoomAt(Math.exp(-event.deltaY * 0.0018), event.clientX, event.clientY);
        return;
      }
      const camera = cameraRef.current;
      const deltaX = event.shiftKey && event.deltaX === 0 ? event.deltaY : event.deltaX;
      const deltaY = event.shiftKey && event.deltaX === 0 ? 0 : event.deltaY;
      applyCamera({
        ...camera,
        x: camera.x - deltaX,
        y: camera.y - deltaY,
      });
    };
    viewport.addEventListener("wheel", onWheel, { passive: false });
    return () => viewport.removeEventListener("wheel", onWheel);
  }, [applyCamera, zoomAt]);

  useEffect(() => {
    const isEditable = (target: EventTarget | null) =>
      target !== null &&
      isElement(target) &&
      Boolean(target.closest("input, textarea, select, [contenteditable='true']"));
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        event.code !== "Space" ||
        !pointerInsideRef.current ||
        isEditable(event.target)
      ) {
        return;
      }
      event.preventDefault();
      setSpaceHeld(true);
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
  }, []);

  const selectFrame = useCallback(
    (id: string | null) => {
      if (selectedIdProp === undefined) {
        setInnerSelectedId(id);
      }
      onSelectedIdChange?.(id);
    },
    [onSelectedIdChange, selectedIdProp],
  );

  const chooseLayerFrame = useCallback(
    (id: string) => {
      selectFrame(id);
      setCompactLayersOpen(false);
    },
    [selectFrame],
  );

  const showGuides = useCallback((x?: number, y?: number) => {
    if (xGuideRef.current) {
      xGuideRef.current.style.opacity = x === undefined ? "0" : "1";
      if (x !== undefined) {
        xGuideRef.current.style.transform = `translateX(${x}px)`;
      }
    }
    if (yGuideRef.current) {
      yGuideRef.current.style.opacity = y === undefined ? "0" : "1";
      if (y !== undefined) {
        yGuideRef.current.style.transform = `translateY(${y}px)`;
      }
    }
  }, []);

  const commitFrameRect = useCallback(
    (id: string, rect: DesignBoardRect) => {
      const rounded = {
        x: Math.round(rect.x),
        y: Math.round(rect.y),
        width: Math.round(rect.width),
      };
      setPositions((current) => ({ ...current, [id]: rounded }));
      const frame = frames.find((candidate) => candidate.id === id);
      if (frame) {
        onFrameChange?.({ ...frame, ...rounded });
      }
    },
    [frames, onFrameChange],
  );

  const moveFrame = useCallback(
    (id: string, dx: number, dy: number) => {
      const frame = boardFrames.find((candidate) => candidate.id === id);
      const rect = layoutRef.current.get(id);
      if (!frame || !rect || frame.locked) {
        return;
      }
      commitFrameRect(id, { ...rect, x: rect.x + dx, y: rect.y + dy });
    },
    [boardFrames, commitFrameRect],
  );

  const resizeFrame = useCallback(
    (id: string, delta: number) => {
      const frame = boardFrames.find((candidate) => candidate.id === id);
      const rect = layoutRef.current.get(id);
      if (!frame || !rect || frame.locked) {
        return;
      }
      commitFrameRect(id, {
        ...rect,
        width: clamp(rect.width + delta, frame.minWidth ?? 240, 1200),
      });
    },
    [boardFrames, commitFrameRect],
  );

  const beginFrameDrag = (
    event: ReactPointerEvent<HTMLDivElement>,
    frame: DesignBoardFrame,
  ) => {
    if (event.button !== 0 || frame.locked) {
      return;
    }
    const target = isElement(event.target) ? event.target : null;
    if (
      target?.closest("button, input, textarea, select, a, [role='separator']") &&
      !target.closest("[data-frame-drag]")
    ) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    selectFrame(frame.id);
    event.currentTarget.querySelector<HTMLElement>("[data-frame-drag]")?.focus();
    const rect = layoutRef.current.get(frame.id) ?? rectOf(frame);
    dragRef.current = {
      id: frame.id,
      pointerId: event.pointerId,
      startClientX: event.clientX,
      startClientY: event.clientY,
      origin: rect,
      current: rect,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const moveFrameDrag = (event: ReactPointerEvent<HTMLDivElement>, id: string) => {
    const drag = dragRef.current;
    if (!drag || drag.id !== id || drag.pointerId !== event.pointerId) {
      return;
    }
    const zoom = cameraRef.current.zoom;
    const scale = screenToLocalScale();
    const raw = {
      ...drag.origin,
      x: drag.origin.x + ((event.clientX - drag.startClientX) * scale) / zoom,
      y: drag.origin.y + ((event.clientY - drag.startClientY) * scale) / zoom,
    };
    const others = Array.from(layoutRef.current.entries())
      .filter(([otherId]) => otherId !== id)
      .map(([, rect]) => rect);
    const snapped = snapBoardRect(raw, others);
    drag.current = snapped.rect;
    const node = frameRefs.current.get(id);
    if (node) {
      node.style.transform = `translate(${snapped.rect.x - drag.origin.x}px, ${snapped.rect.y - drag.origin.y}px)`;
    }
    showGuides(snapped.xGuide, snapped.yGuide);
  };

  const endFrameDrag = (event: ReactPointerEvent<HTMLDivElement>, id: string) => {
    const drag = dragRef.current;
    if (!drag || drag.id !== id || drag.pointerId !== event.pointerId) {
      return;
    }
    dragRef.current = null;
    showGuides();
    commitFrameRect(id, drag.current);
    const node = frameRefs.current.get(id);
    requestAnimationFrame(() => {
      if (node) {
        node.style.transform = "";
      }
    });
  };

  const beginResize = (
    event: ReactPointerEvent<HTMLDivElement>,
    frame: DesignBoardFrame,
  ) => {
    if (event.button !== 0 || frame.locked) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    selectFrame(frame.id);
    event.currentTarget.focus();
    const rect = layoutRef.current.get(frame.id) ?? rectOf(frame);
    resizeRef.current = {
      id: frame.id,
      pointerId: event.pointerId,
      startClientX: event.clientX,
      startClientY: event.clientY,
      origin: rect,
      current: rect,
      minWidth: frame.minWidth ?? 240,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const moveResize = (event: ReactPointerEvent<HTMLDivElement>, id: string) => {
    const resize = resizeRef.current;
    if (!resize || resize.id !== id || resize.pointerId !== event.pointerId) {
      return;
    }
    const width = clamp(
      resize.origin.width +
        ((event.clientX - resize.startClientX) * screenToLocalScale()) /
          cameraRef.current.zoom,
      resize.minWidth,
      1200,
    );
    resize.current = { ...resize.origin, width };
    const artboard = frameRefs.current
      .get(id)
      ?.querySelector<HTMLElement>("[data-board-artboard]");
    if (artboard) {
      artboard.style.width = `${width}px`;
    }
  };

  const endResize = (event: ReactPointerEvent<HTMLDivElement>, id: string) => {
    const resize = resizeRef.current;
    if (!resize || resize.id !== id || resize.pointerId !== event.pointerId) {
      return;
    }
    resizeRef.current = null;
    commitFrameRect(id, resize.current);
    const artboard = frameRefs.current
      .get(id)
      ?.querySelector<HTMLElement>("[data-board-artboard]");
    requestAnimationFrame(() => {
      if (artboard) {
        artboard.style.width = "";
      }
    });
  };

  const onFrameKeyDown = (
    event: ReactKeyboardEvent<HTMLButtonElement>,
    frame: DesignBoardFrame,
  ) => {
    const step = event.shiftKey ? 10 : 1;
    let move: readonly [number, number] | undefined;
    switch (event.key) {
      case "ArrowLeft":
        move = [-step, 0];
        break;
      case "ArrowRight":
        move = [step, 0];
        break;
      case "ArrowUp":
        move = [0, -step];
        break;
      case "ArrowDown":
        move = [0, step];
        break;
      default:
        return;
    }
    event.preventDefault();
    selectFrame(frame.id);
    moveFrame(frame.id, move[0], move[1]);
  };

  const onViewportKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    const target = isElement(event.target) ? event.target : null;
    if (target?.closest("input, textarea, select, [contenteditable='true']")) {
      return;
    }
    if (event.key === "Escape") {
      event.preventDefault();
      selectFrame(null);
    } else if (event.key === "+" || event.key === "=") {
      event.preventDefault();
      zoomAt(1.18);
    } else if (event.key === "-") {
      event.preventDefault();
      zoomAt(0.85);
    } else if (event.key === "0") {
      event.preventDefault();
      zoomAt(1 / cameraRef.current.zoom);
    } else if ((event.key === "1" && event.shiftKey) || event.key === "!") {
      event.preventDefault();
      fitView();
    } else {
      return;
    }
    event.stopPropagation();
  };

  const onCanvasPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    const target = isElement(event.target) ? event.target : null;
    if (
      (event.button !== 0 && event.button !== 1) ||
      target?.closest("[data-board-frame]")
    ) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    selectFrame(null);
    const wantsPan = event.button === 1 || spaceHeld || event.pointerType !== "mouse";
    if (!wantsPan) {
      return;
    }
    setPanning(true);
    panRef.current = {
      pointerId: event.pointerId,
      startClientX: event.clientX,
      startClientY: event.clientY,
      originX: cameraRef.current.x,
      originY: cameraRef.current.y,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const onCanvasPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    pointerInsideRef.current = true;
    event.stopPropagation();
    const pan = panRef.current;
    if (!pan || pan.pointerId !== event.pointerId) {
      return;
    }
    const scale = screenToLocalScale();
    applyCamera({
      ...cameraRef.current,
      x: pan.originX + (event.clientX - pan.startClientX) * scale,
      y: pan.originY + (event.clientY - pan.startClientY) * scale,
    });
  };

  const onCanvasPointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    event.stopPropagation();
    if (panRef.current?.pointerId !== event.pointerId) {
      return;
    }
    panRef.current = null;
    setPanning(false);
  };

  if (frames.length === 0) {
    return (
      <BoardCanvas
        className={className}
        innerClassName="flex items-center justify-center"
      >
        <EmptyState
          icon={GridFour}
          title={labels.emptyTitle}
          description={labels.emptyDescription}
        />
      </BoardCanvas>
    );
  }

  return (
    <BoardCanvas className={className}>
      <p id={instructionsId} className="sr-only">
        {labels.instructions}
      </p>
      <div
        ref={viewportRef}
        role="group"
        aria-label={labels.canvas}
        aria-describedby={instructionsId}
        className={cn(
          "absolute inset-0 touch-none overflow-hidden @2xl:start-48 @2xl:end-56",
          panning ? "cursor-grabbing" : spaceHeld ? "cursor-grab" : "cursor-default",
        )}
        onKeyDown={onViewportKeyDown}
        onPointerEnter={() => {
          pointerInsideRef.current = true;
        }}
        onPointerLeave={() => {
          pointerInsideRef.current = false;
        }}
        onPointerDown={onCanvasPointerDown}
        onPointerMove={onCanvasPointerMove}
        onPointerUp={onCanvasPointerUp}
        onPointerCancel={onCanvasPointerUp}
      >
        <div
          ref={worldRef}
          className="absolute top-0 left-0 size-0"
          style={{
            transform: "translate3d(48px, 40px, 0) scale(0.62)",
            transformOrigin: "0 0",
          }}
        >
          <div
            ref={xGuideRef}
            aria-hidden="true"
            className="pointer-events-none absolute top-[-1200px] h-[4200px] w-px bg-brand opacity-0 transition-opacity"
          />
          <div
            ref={yGuideRef}
            aria-hidden="true"
            className="pointer-events-none absolute left-[-1200px] h-px w-[4200px] bg-brand opacity-0 transition-opacity"
          />
          {boardFrames.map((frame) => {
            const selected = frame.id === selectedId;
            return (
              <div
                key={frame.id}
                ref={(node) => {
                  if (node) {
                    frameRefs.current.set(frame.id, node);
                  } else {
                    frameRefs.current.delete(frame.id);
                  }
                }}
                data-board-frame=""
                className="group/board-frame absolute select-none"
                style={{ left: frame.x, top: frame.y, width: frame.width }}
                onPointerDown={(event) => beginFrameDrag(event, frame)}
                onPointerMove={(event) => moveFrameDrag(event, frame.id)}
                onPointerUp={(event) => endFrameDrag(event, frame.id)}
                onPointerCancel={(event) => endFrameDrag(event, frame.id)}
              >
                <Pressable
                  data-frame-label=""
                  data-frame-drag=""
                  press={false}
                  aria-current={selected ? "true" : undefined}
                  aria-label={labels.selectFrame(frame.title)}
                  aria-describedby={instructionsId}
                  onClick={() => selectFrame(frame.id)}
                  onKeyDown={(event) => onFrameKeyDown(event, frame)}
                  className="mb-1 flex h-6 max-w-full origin-bottom-left cursor-move items-center gap-2 px-0.5 text-start outline-none focus-visible:underline focus-visible:underline-offset-4"
                >
                  <span
                    className={cn(
                      "truncate text-[0.6875rem] font-medium",
                      selected
                        ? "text-brand"
                        : "text-muted-foreground group-hover/board-frame:text-foreground",
                    )}
                  >
                    {frame.title}
                  </span>
                </Pressable>
                <div
                  data-board-artboard=""
                  data-selected={selected || undefined}
                  className={cn(
                    "relative rounded-sm bg-background outline-2 outline-offset-1 transition-[outline-color]",
                    selected
                      ? "outline-brand"
                      : "outline-foreground/10 group-hover/board-frame:outline-foreground/20",
                  )}
                  style={{ width: frame.width }}
                >
                  <div className="overflow-hidden rounded-[inherit]">
                    <div
                      aria-hidden="true"
                      inert
                      className="pointer-events-none select-none"
                    >
                      {frame.content}
                    </div>
                  </div>
                  <div
                    data-resize-hit=""
                    role="separator"
                    aria-orientation="vertical"
                    aria-label={labels.resizeFrame(frame.title)}
                    aria-valuemin={frame.minWidth ?? 240}
                    aria-valuemax={1200}
                    aria-valuenow={Math.round(frame.width)}
                    tabIndex={frame.locked ? -1 : 0}
                    onPointerDown={(event) => beginResize(event, frame)}
                    onPointerMove={(event) => moveResize(event, frame.id)}
                    onPointerUp={(event) => endResize(event, frame.id)}
                    onPointerCancel={(event) => endResize(event, frame.id)}
                    onKeyDown={(event) => {
                      if (event.key === "ArrowRight") {
                        event.preventDefault();
                        resizeFrame(frame.id, event.shiftKey ? 20 : 4);
                      } else if (event.key === "ArrowLeft") {
                        event.preventDefault();
                        resizeFrame(frame.id, event.shiftKey ? -20 : -4);
                      }
                    }}
                    className={cn(
                      "group/resize absolute inset-y-0 -end-2.5 z-10 flex w-5 cursor-ew-resize touch-none items-center justify-center transition-opacity outline-none",
                      selected
                        ? "opacity-100"
                        : "pointer-events-none opacity-0 group-focus-within/board-frame:pointer-events-auto group-focus-within/board-frame:opacity-100 group-hover/board-frame:pointer-events-auto group-hover/board-frame:opacity-100",
                      frame.locked && "hidden",
                    )}
                  >
                    <span
                      data-resize-handle=""
                      className="block size-2 origin-center rounded-[2px] bg-brand ring-2 ring-background"
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div
        className={cn(
          "absolute end-3 bottom-3 z-20 flex items-center gap-1 rounded-full p-1 @2xl:end-60",
          floating,
        )}
      >
        <IconButton
          size="xs"
          icon={Minus}
          iconWeight="bold"
          label={labels.zoomOut}
          onClick={() => zoomAt(0.85)}
        />
        <Button
          size="xs"
          variant="quiet"
          onClick={fitView}
          title={labels.fitView}
          className="min-w-11 px-1.5 font-mono text-[0.6875rem] tabular-nums"
        >
          <span ref={zoomLabelRef}>62%</span>
        </Button>
        <IconButton
          size="xs"
          icon={Plus}
          iconWeight="bold"
          label={labels.zoomIn}
          onClick={() => zoomAt(1.18)}
        />
        <IconButton
          size="xs"
          icon={ArrowsOutSimple}
          label={labels.fitView}
          onClick={fitView}
        />
      </div>

      <nav
        aria-label={labels.layers}
        className={cn(
          "absolute start-0 top-0 bottom-0 z-20 hidden w-48 flex-col border-e border-border bg-surface-inset p-1.5 @2xl:flex",
        )}
      >
        <h3 className={cn("px-2 py-1.5 font-medium", textSize.body)}>{labels.layers}</h3>
        <div className={cn("min-h-0 flex-1", scrolling.y)}>
          {boardFrames.map((frame) => (
            <ListRow
              key={frame.id}
              icon={FrameCorners}
              current={frame.id === selectedId}
              onClick={() => chooseLayerFrame(frame.id)}
              trailing={
                frame.locked ? (
                  <span className="text-[0.625rem] text-muted-foreground">
                    {labels.locked}
                  </span>
                ) : undefined
              }
            >
              {frame.title}
            </ListRow>
          ))}
        </div>
      </nav>

      <div className="absolute start-3 bottom-3 z-30 flex flex-col items-start gap-2 @2xl:hidden">
        {compactLayersOpen && (
          <nav
            aria-label={labels.layers}
            className={cn("max-h-56 w-56 overflow-hidden rounded-2xl p-1.5", floating)}
          >
            <h3 className={cn("px-2 py-1.5 font-medium", textSize.body)}>
              {labels.layers}
            </h3>
            <div className={cn("max-h-44", scrolling.y)}>
              {boardFrames.map((frame) => (
                <ListRow
                  key={frame.id}
                  icon={FrameCorners}
                  current={frame.id === selectedId}
                  onClick={() => chooseLayerFrame(frame.id)}
                  trailing={
                    frame.locked ? (
                      <span className="text-[0.625rem] text-muted-foreground">
                        {labels.locked}
                      </span>
                    ) : undefined
                  }
                >
                  {frame.title}
                </ListRow>
              ))}
            </div>
          </nav>
        )}
        <div className={cn("rounded-full p-1", floating)}>
          <IconButton
            size="xs"
            icon={List}
            iconWeight="bold"
            label={labels.layers}
            aria-expanded={compactLayersOpen}
            onClick={() => setCompactLayersOpen((open) => !open)}
          />
        </div>
      </div>

      <aside
        className={cn(
          "absolute end-3 top-3 z-20 w-44 rounded-2xl p-3 @2xl:end-0 @2xl:top-0 @2xl:bottom-0 @2xl:w-56 @2xl:rounded-none @2xl:border-s @2xl:border-border @2xl:bg-surface-inset @2xl:shadow-none @2xl:dark:bg-surface-inset",
          selectedFrame ? "block" : "hidden @2xl:block",
          floating,
        )}
      >
        <h3 className={cn("font-medium", textSize.body)}>{labels.inspector}</h3>
        {selectedFrame ? (
          <div className="mt-3 flex flex-col gap-3">
            <div className="min-w-0">
              <p className={cn("truncate font-medium", textSize.body)}>
                {selectedFrame.title}
              </p>
              <p className={cn("truncate text-muted-foreground", textSize.meta)}>
                {labels.kind(selectedFrame.kind ?? "screen")}
                {selectedFrame.description ? ` · ${selectedFrame.description}` : ""}
              </p>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <BoardNumberInput
                key={`${selectedFrame.id}-x`}
                label={labels.x}
                value={selectedFrame.x}
                disabled={selectedFrame.locked}
                onCommit={(value) =>
                  commitFrameRect(selectedFrame.id, {
                    ...rectOf(selectedFrame),
                    x: value,
                  })
                }
              />
              <BoardNumberInput
                key={`${selectedFrame.id}-y`}
                label={labels.y}
                value={selectedFrame.y}
                disabled={selectedFrame.locked}
                onCommit={(value) =>
                  commitFrameRect(selectedFrame.id, {
                    ...rectOf(selectedFrame),
                    y: value,
                  })
                }
              />
              <BoardNumberInput
                key={`${selectedFrame.id}-width`}
                label={labels.width}
                value={selectedFrame.width}
                disabled={selectedFrame.locked}
                onCommit={(value) =>
                  commitFrameRect(selectedFrame.id, {
                    ...rectOf(selectedFrame),
                    width: clamp(value, selectedFrame.minWidth ?? 240, 1200),
                  })
                }
              />
            </div>
            <p className={cn("text-muted-foreground", textSize.meta)}>
              {labels.autoHeight}
            </p>
          </div>
        ) : (
          <div className="mt-3">
            <p className={cn("font-medium", textSize.body)}>{labels.noSelection}</p>
            <p className={cn("mt-1 text-muted-foreground", textSize.meta)}>
              {labels.instructions}
            </p>
          </div>
        )}
      </aside>
    </BoardCanvas>
  );
}

function BoardNumberInput({
  label,
  value,
  disabled,
  onCommit,
}: {
  label: string;
  value: number;
  disabled?: boolean;
  onCommit: (value: number) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <label className="flex min-w-0 flex-col gap-1">
      <span className="px-1 text-[0.6875rem] text-muted-foreground">{label}</span>
      <input
        type="number"
        value={draft ?? String(Math.round(value))}
        disabled={disabled}
        onFocus={() => setDraft(String(Math.round(value)))}
        onBlur={() => setDraft(null)}
        onChange={(event) => {
          setDraft(event.target.value);
          const next = Number(event.target.value);
          if (event.target.value !== "" && Number.isFinite(next)) {
            onCommit(next);
          }
        }}
        className={cn(
          fieldClasses({ size: "sm" }),
          "px-2.5 font-mono text-xs tabular-nums",
        )}
      />
    </label>
  );
}
