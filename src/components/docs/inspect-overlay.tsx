"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent, RefObject } from "react";
import {
  RULER_CLEARANCE,
  RULER_PX,
  bandLabelVisible,
  boxFromRects,
  crumbPlacement,
  overrideClasses,
  paddingOverride,
  resizeOverride,
} from "@/lib/inspect-box";
import type { BoxOverride, Edge, PaddingSide } from "@/lib/inspect-box";
import { cn } from "@/lib/utils";

export type SizePatch = {
  width?: number;
  height?: number;
  paddingTop?: number;
  paddingRight?: number;
  paddingBottom?: number;
  paddingLeft?: number;
};

export type InspectSelection = {
  element: Element;
  label: string;
  pathKey: string;
  width: number;
  height: number;
  padding: { top: number; right: number; bottom: number; left: number };
  ancestors: Array<{ element: Element; label: string }>;
};

type Sides = { top: number; right: number; bottom: number; left: number };

type OverlayBox = {
  x: number;
  y: number;
  w: number;
  h: number;
  cssWidth: number;
  cssHeight: number;
  zoom: number;
  panelHeight: number;
  /** Whether the chip row's band above/below the box is free of other content. */
  chipsAboveFree: boolean;
  chipsBelowFree: boolean;
  padding: Sides;
  margin: Sides;
  border: Sides;
  gap: { row: number; col: number } | null;
};

const px = (value: string) => {
  const n = Number.parseFloat(value);
  return Number.isFinite(n) ? n : 0;
};

function sides(cs: CSSStyleDeclaration, kind: "padding" | "margin" | "border"): Sides {
  const get = (side: string) =>
    px(
      kind === "border"
        ? cs.getPropertyValue(`border-${side}-width`)
        : cs.getPropertyValue(`${kind}-${side}`),
    );
  return {
    top: get("top"),
    right: get("right"),
    bottom: get("bottom"),
    left: get("left"),
  };
}

function elementLabel(el: Element): string {
  if (el.hasAttribute("data-testid")) {
    return "Stage";
  }
  const named = el.getAttribute("aria-label")?.trim();
  if (named) {
    return named.slice(0, 18);
  }
  const cls = typeof el.className === "string" ? el.className.trim().split(/\s+/)[0] : "";
  const tag = el.tagName.toLowerCase();
  return cls ? `${tag}.${cls.replaceAll(/[:[\]/]/g, "").slice(0, 16)}` : tag;
}

function elementPath(el: Element, root: Element): string {
  const parts: Array<string> = [];
  let cur: Element | null = el;
  while (cur && cur !== root) {
    const parent: Element | null = cur.parentElement;
    if (!parent) {
      break;
    }
    const index = Array.from(parent.children).indexOf(cur) + 1;
    parts.unshift(`${cur.tagName.toLowerCase()}:nth-child(${index})`);
    cur = parent;
  }
  return parts.length > 0 ? parts.join(" > ") : "root";
}

function hasStyle(el: Element): el is Element & { style: CSSStyleDeclaration } {
  return "style" in el;
}

function styleOf(el: Element): CSSStyleDeclaration | null {
  return hasStyle(el) ? el.style : null;
}

function ancestorChain(
  el: Element,
  root: Element,
): Array<{ element: Element; label: string }> {
  const chain: Array<{ element: Element; label: string }> = [];
  let cur: Element | null = el;
  while (cur) {
    chain.unshift({ element: cur, label: elementLabel(cur) });
    if (cur === root) {
      break;
    }
    cur = cur.parentElement;
  }
  return chain;
}

/** SVG shapes paint as one glyph; hovering a path should select its icon. */
const SVG_GRAPHIC_TAGS = new Set([
  "path",
  "circle",
  "rect",
  "line",
  "polyline",
  "polygon",
  "ellipse",
  "g",
  "use",
]);

/** Tags that always count as a hoverable surface of their own. */
const SURFACE_TAGS = new Set([
  "button",
  "a",
  "input",
  "textarea",
  "select",
  "option",
  "label",
  "p",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "li",
  "td",
  "th",
  "code",
  "pre",
  "svg",
  "img",
  "canvas",
  "video",
  "hr",
]);

function hasDirectText(el: Element): boolean {
  for (const node of el.childNodes) {
    if (node.nodeType === 3 && node.textContent?.trim()) {
      return true;
    }
  }
  return false;
}

/**
 * Layout-only wrappers (the demos' flex columns, empty stage space) paint
 * nothing of their own. Hovering them, or the gaps inside them, must not
 * select them; a wrapper only counts when it carries a visual surface or
 * direct text, or sits inside an interactive ancestor.
 */
function isInvisibleLayoutWrapper(el: Element): boolean {
  if (SURFACE_TAGS.has(el.tagName.toLowerCase())) {
    return false;
  }
  if (el.closest("button, a") || hasDirectText(el)) {
    return false;
  }
  const cs = getComputedStyle(el);
  if (cs.backgroundColor !== "transparent" && cs.backgroundColor !== "rgba(0, 0, 0, 0)") {
    return false;
  }
  if (cs.backgroundImage !== "none") {
    return false;
  }
  if (
    px(cs.borderTopWidth) ||
    px(cs.borderRightWidth) ||
    px(cs.borderBottomWidth) ||
    px(cs.borderLeftWidth)
  ) {
    return false;
  }
  if (cs.boxShadow !== "none") {
    return false;
  }
  if (cs.outlineStyle !== "none" && px(cs.outlineWidth) > 0) {
    return false;
  }
  if (cs.backdropFilter !== "none") {
    return false;
  }
  return true;
}

/**
 * The element a hover point should select, or null for no selection: SVG
 * shape children resolve to their icon (or the button around it), the
 * stage wrapper itself never selects, and invisible layout wrappers walk
 * up to the first ancestor with a visual surface (never past the stage).
 */
function hoverTargetFrom(el: Element, demo: Element): Element | null {
  let target: Element = el;
  if (SVG_GRAPHIC_TAGS.has(target.tagName.toLowerCase())) {
    const svg = target.closest("svg");
    if (svg) {
      const interactive = svg.closest("button, a");
      target = interactive && demo.contains(interactive) ? interactive : svg;
    }
  }
  if (target === demo || !demo.contains(target)) {
    return null;
  }
  if (isInvisibleLayoutWrapper(target)) {
    let cur: Element | null = target.parentElement;
    while (cur && cur !== demo) {
      if (!isInvisibleLayoutWrapper(cur)) {
        return cur;
      }
      cur = cur.parentElement;
    }
    return null;
  }
  return target;
}

type DragState = {
  kind: "resize" | "padding";
  edge: Edge | null;
  side: PaddingSide | null;
  el: Element;
  startX: number;
  startY: number;
  startWidth: number;
  startHeight: number;
  startMarginLeft: number;
  startMarginTop: number;
  startPadding: Sides;
  zoom: number;
};

const EDGES: Array<{ edge: Edge; cursor: string; dx: number; dy: number }> = [
  { edge: "nw", cursor: "nwse-resize", dx: -3, dy: -3 },
  { edge: "n", cursor: "ns-resize", dx: 0, dy: -3 },
  { edge: "ne", cursor: "nesw-resize", dx: 3, dy: -3 },
  { edge: "e", cursor: "ew-resize", dx: 3, dy: 0 },
  { edge: "se", cursor: "nwse-resize", dx: 3, dy: 3 },
  { edge: "s", cursor: "ns-resize", dx: 0, dy: 3 },
  { edge: "sw", cursor: "nesw-resize", dx: -3, dy: 3 },
  { edge: "w", cursor: "ew-resize", dx: -3, dy: 0 },
];

function edgePosition(edge: Edge, b: OverlayBox) {
  const midX = b.x + b.w / 2;
  const midY = b.y + b.h / 2;
  switch (edge) {
    case "nw":
      return { x: b.x, y: b.y };
    case "n":
      return { x: midX, y: b.y };
    case "ne":
      return { x: b.x + b.w, y: b.y };
    case "e":
      return { x: b.x + b.w, y: midY };
    case "se":
      return { x: b.x + b.w, y: b.y + b.h };
    case "s":
      return { x: midX, y: b.y + b.h };
    case "sw":
      return { x: b.x, y: b.y + b.h };
    case "w":
      return { x: b.x, y: midY };
  }
}

/**
 * Devtools-style hover overlay for the playground stage: box-model bands
 * with pixel labels, rulers, and drag handles that resize the hovered
 * element or its padding via playground-only inline overrides.
 */
export function useInspectOverlay({
  panelRef,
  demoRef,
  enabled,
}: {
  panelRef: RefObject<Element | null>;
  demoRef: RefObject<Element | null>;
  enabled: boolean;
}) {
  const overridesRef = useRef(new Map<Element, BoxOverride>());
  const [hoverEl, setHoverEl] = useState<Element | null>(null);
  const [pinnedEl, setPinnedEl] = useState<Element | null>(null);
  const [box, setBox] = useState<OverlayBox | null>(null);
  const [selection, setSelection] = useState<InspectSelection | null>(null);
  const dragRef = useRef<DragState | null>(null);
  const measuredRef = useRef<OverlayBox | null>(null);
  const target = pinnedEl ?? hoverEl;
  const targetRef = useRef<Element | null>(null);
  useEffect(() => {
    targetRef.current = target;
  }, [target]);
  const [tweaks, setTweaks] = useState<Array<{ path: string; classes: Array<string> }>>(
    [],
  );
  const tweaksKeyRef = useRef("");
  const selectionRef = useRef<InspectSelection | null>(null);

  // Recompute the Usage-tab tweaks list from the override store; called
  // on every change so the Size tab and Usage stay in step even when no
  // element is hovered.
  const syncTweaks = useCallback(() => {
    const demo = demoRef.current;
    if (!demo) {
      return;
    }
    const next: Array<{ path: string; classes: Array<string> }> = [];
    for (const [el, override] of overridesRef.current) {
      const classes = overrideClasses(override);
      if (classes.length > 0) {
        next.push({ path: elementPath(el, demo), classes });
      }
    }
    const key = next.map((t) => `${t.path}=${t.classes.join(" ")}`).join("|");
    if (key !== tweaksKeyRef.current) {
      tweaksKeyRef.current = key;
      setTweaks(next);
    }
  }, [demoRef]);

  const applyToElement = useCallback((el: Element, patch: BoxOverride) => {
    const style = styleOf(el);
    if (!style) {
      return;
    }
    if (patch.width !== undefined) {
      style.width = `${patch.width}px`;
    }
    if (patch.height !== undefined) {
      style.height = `${patch.height}px`;
    }
    if (patch.paddingTop !== undefined) {
      style.paddingTop = `${patch.paddingTop}px`;
    }
    if (patch.paddingRight !== undefined) {
      style.paddingRight = `${patch.paddingRight}px`;
    }
    if (patch.paddingBottom !== undefined) {
      style.paddingBottom = `${patch.paddingBottom}px`;
    }
    if (patch.paddingLeft !== undefined) {
      style.paddingLeft = `${patch.paddingLeft}px`;
    }
    if (patch.marginLeft !== undefined) {
      style.marginLeft = `${patch.marginLeft}px`;
    }
    if (patch.marginTop !== undefined) {
      style.marginTop = `${patch.marginTop}px`;
    }
  }, []);

  const setOverride = useCallback(
    (el: Element, patch: BoxOverride) => {
      overridesRef.current.set(el, { ...overridesRef.current.get(el), ...patch });
      applyToElement(el, patch);
      syncTweaks();
    },
    [applyToElement, syncTweaks],
  );

  const clearElementStyles = useCallback((el: Element) => {
    const style = styleOf(el);
    if (!style) {
      return;
    }
    style.width = "";
    style.height = "";
    style.paddingTop = "";
    style.paddingRight = "";
    style.paddingBottom = "";
    style.paddingLeft = "";
    style.marginLeft = "";
    style.marginTop = "";
  }, []);

  const clearElement = useCallback(
    (el: Element) => {
      overridesRef.current.delete(el);
      clearElementStyles(el);
      syncTweaks();
    },
    [clearElementStyles, syncTweaks],
  );

  const clearAll = useCallback(() => {
    for (const el of overridesRef.current.keys()) {
      clearElementStyles(el);
    }
    overridesRef.current.clear();
    tweaksKeyRef.current = "";
    setTweaks([]);
    selectionRef.current = null;
    setPinnedEl(null);
    setHoverEl(null);
    setSelection(null);
  }, [clearElementStyles]);

  const measure = useCallback(
    (el: Element): OverlayBox | null => {
      const panel = panelRef.current;
      const demo = demoRef.current;
      if (!panel || !demo || !el.isConnected) {
        return null;
      }
      const rect = el.getBoundingClientRect();
      if (rect.width < 1 || rect.height < 1) {
        return null;
      }
      const zoom =
        Number.parseFloat(getComputedStyle(demo).getPropertyValue("zoom")) || 1;
      const panelRect = panel.getBoundingClientRect();
      const core = boxFromRects(rect, panelRect, zoom);
      const cs = getComputedStyle(el);
      const rowGap = px(cs.rowGap);
      const colGap = px(cs.columnGap);
      const display = cs.display;
      const margin = sides(cs, "margin");
      // A chip band is blocked when sampled points hit demo content that
      // is not the target, inside it, or an ancestor background (those
      // fill the space around every element without painting over it).
      const marginX = core.x - margin.left * zoom;
      const marginY = core.y - margin.top * zoom;
      const marginH = core.h + (margin.top + margin.bottom) * zoom;
      const bandBlocked = (top: number) => {
        const left = Math.max(RULER_PX + 6, marginX);
        const right = Math.min(panelRect.width - 8, left + 280);
        // Probe two lines through the 24px row: neighbour text (a field
        // label above, helper text below) rarely covers the row centre.
        for (const dy of [6, 18]) {
          const midY = panelRect.top + top + dy;
          for (let x = left + 4; x <= right; x += 16) {
            const hit = document
              .elementsFromPoint(panelRect.left + x, midY)
              .find((candidate) => !candidate.closest("[data-inspect]"));
            if (hit && demo.contains(hit) && !el.contains(hit) && !hit.contains(el)) {
              return true;
            }
          }
        }
        return false;
      };
      return {
        ...core,
        panelHeight: panelRect.height,
        chipsAboveFree: !bandBlocked(Math.max(RULER_PX + 8, marginY - 34)),
        chipsBelowFree: !bandBlocked(marginY + marginH + 10),
        padding: sides(cs, "padding"),
        margin,
        border: sides(cs, "border"),
        gap:
          (display === "flex" || display === "grid") && (rowGap > 0 || colGap > 0)
            ? { row: rowGap, col: colGap }
            : null,
      };
    },
    [panelRef, demoRef],
  );

  // Track the target every frame while one is active (scroll, zoom and
  // drags all move it); only publish when something actually changed.
  useEffect(() => {
    if (!enabled || !target) {
      measuredRef.current = null;
      return;
    }
    let alive = true;
    let raf = 0;
    const tick = () => {
      if (!alive) {
        return;
      }
      const demo = demoRef.current;
      const next = measure(target);
      measuredRef.current = next;
      setBox((prev) => {
        if (!next) {
          return prev ? null : prev;
        }
        if (
          prev &&
          prev.x === next.x &&
          prev.y === next.y &&
          prev.w === next.w &&
          prev.h === next.h &&
          prev.zoom === next.zoom &&
          prev.chipsAboveFree === next.chipsAboveFree &&
          prev.chipsBelowFree === next.chipsBelowFree
        ) {
          return prev;
        }
        return next;
      });
      const prevSel = selectionRef.current;
      if (!next) {
        if (prevSel) {
          selectionRef.current = null;
          setSelection(null);
        }
      } else {
        const chain = demo ? ancestorChain(target, demo) : [];
        const snap: InspectSelection = {
          element: target,
          label: elementLabel(target),
          pathKey: chain.map((c) => c.label).join(" > "),
          width: Math.round(next.cssWidth),
          height: Math.round(next.cssHeight),
          padding: {
            top: Math.round(next.padding.top),
            right: Math.round(next.padding.right),
            bottom: Math.round(next.padding.bottom),
            left: Math.round(next.padding.left),
          },
          ancestors: chain,
        };
        const unchanged =
          prevSel &&
          prevSel.element === snap.element &&
          prevSel.width === snap.width &&
          prevSel.height === snap.height &&
          prevSel.padding.top === snap.padding.top &&
          prevSel.padding.right === snap.padding.right &&
          prevSel.padding.bottom === snap.padding.bottom &&
          prevSel.padding.left === snap.padding.left &&
          prevSel.pathKey === snap.pathKey;
        if (!unchanged) {
          selectionRef.current = snap;
          setSelection(snap);
        }
      }
      syncTweaks();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
    };
  }, [enabled, target, measure, demoRef, syncTweaks]);

  // Hover tracking, wired onto the stage panel by the parent; overlay
  // handles never retarget.
  const onHoverMove = useCallback(
    (event: ReactPointerEvent) => {
      if (!enabled || dragRef.current) {
        return;
      }
      const demo = demoRef.current;
      const el = document.elementFromPoint(event.clientX, event.clientY);
      if (el?.closest("[data-inspect]")) {
        // Over a handle/zone/chip: keep the current target.
        return;
      }
      if (!demo || !el || !demo.contains(el)) {
        setHoverEl((prev) => (prev ? null : prev));
        return;
      }
      const target = hoverTargetFrom(el, demo);
      setHoverEl((prev) => (prev === target ? prev : target));
    },
    [enabled, demoRef],
  );
  const onHoverLeave = useCallback(() => {
    setHoverEl((prev) => (prev ? null : prev));
  }, []);

  // Esc resets the active element's overrides (and unpins it).
  useEffect(() => {
    if (!enabled) {
      return;
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && targetRef.current) {
        clearElement(targetRef.current);
        setPinnedEl(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [enabled, clearElement]);

  const startDrag =
    (kind: DragState["kind"], edge: Edge | null, side: PaddingSide | null) =>
    (event: ReactPointerEvent<HTMLElement>) => {
      const el = targetRef.current;
      const measured = measuredRef.current;
      if (!el || !measured) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      event.currentTarget.setPointerCapture(event.pointerId);
      dragRef.current = {
        kind,
        edge,
        side,
        el,
        startX: event.clientX,
        startY: event.clientY,
        startWidth: measured.cssWidth,
        startHeight: measured.cssHeight,
        startMarginLeft: measured.margin.left,
        startMarginTop: measured.margin.top,
        startPadding: measured.padding,
        zoom: measured.zoom,
      };
    };

  const moveDrag = (event: ReactPointerEvent<HTMLElement>) => {
    const drag = dragRef.current;
    if (!drag) {
      return;
    }
    const dx = (event.clientX - drag.startX) / drag.zoom;
    const dy = (event.clientY - drag.startY) / drag.zoom;
    if (drag.kind === "resize" && drag.edge) {
      setOverride(
        drag.el,
        resizeOverride(
          {
            width: drag.startWidth,
            height: drag.startHeight,
            marginLeft: drag.startMarginLeft,
            marginTop: drag.startMarginTop,
          },
          drag.edge,
          dx,
          dy,
          { fine: event.shiftKey, center: event.altKey },
        ),
      );
    } else if (drag.kind === "padding" && drag.side) {
      const start =
        drag.side === "top"
          ? drag.startPadding.top
          : drag.side === "right"
            ? drag.startPadding.right
            : drag.side === "bottom"
              ? drag.startPadding.bottom
              : drag.startPadding.left;
      const delta = drag.side === "top" || drag.side === "bottom" ? dy : dx;
      // Dragging the left band rightwards shrinks it; every other side
      // grows in the drag direction.
      const sign = drag.side === "left" ? -1 : 1;
      setOverride(
        drag.el,
        paddingOverride(start, drag.side, sign * delta, event.shiftKey),
      );
    }
  };

  const endDrag = () => {
    dragRef.current = null;
  };

  const patchSelection = useCallback(
    (patch: SizePatch) => {
      const el = selectionRef.current?.element ?? targetRef.current;
      if (el) {
        setOverride(el, patch);
      }
    },
    [setOverride],
  );

  const resetSelection = useCallback(() => {
    const el = selectionRef.current?.element ?? targetRef.current;
    if (el) {
      clearElement(el);
    }
  }, [clearElement]);

  const node =
    enabled && box && target ? (
      <InspectBoxView
        box={box}
        selection={selection}
        onPin={setPinnedEl}
        onStartResize={(edge) => startDrag("resize", edge, null)}
        onStartPadding={(side) => startDrag("padding", null, side)}
        onMove={moveDrag}
        onEnd={endDrag}
        onResetTarget={() => targetRef.current && clearElement(targetRef.current)}
      />
    ) : null;

  return {
    node,
    selection: enabled ? selection : null,
    clearAll,
    clearElement,
    patchSelection,
    resetSelection,
    tweaks,
    onHoverMove,
    onHoverLeave,
  };
}

function labelChip(text: string, style: React.CSSProperties, tone: "brand" | "muted") {
  return (
    <span
      className={cn(
        "pointer-events-none absolute rounded-md px-1 py-px font-mono text-[9px] leading-tight tabular-nums",
        tone === "brand"
          ? "bg-brand text-brand-foreground"
          : "bg-surface-raised text-muted-foreground",
      )}
      style={style}
    >
      {text}
    </span>
  );
}

function InspectBoxView({
  box,
  selection,
  onPin,
  onStartResize,
  onStartPadding,
  onMove,
  onEnd,
  onResetTarget,
}: {
  box: OverlayBox;
  selection: InspectSelection | null;
  onPin: (el: Element) => void;
  onStartResize: (edge: Edge) => (event: ReactPointerEvent<HTMLElement>) => void;
  onStartPadding: (side: PaddingSide) => (event: ReactPointerEvent<HTMLElement>) => void;
  onMove: (event: ReactPointerEvent<HTMLElement>) => void;
  onEnd: () => void;
  onResetTarget: () => void;
}) {
  const z = box.zoom;
  const marginBox = {
    x: box.x - box.margin.left * z,
    y: box.y - box.margin.top * z,
    w: box.w + (box.margin.left + box.margin.right) * z,
    h: box.h + (box.margin.top + box.margin.bottom) * z,
  };
  const content = {
    x: box.x + (box.border.left + box.padding.left) * z,
    y: box.y + (box.border.top + box.padding.top) * z,
    w: Math.max(
      0,
      box.w -
        (box.border.left + box.border.right + box.padding.left + box.padding.right) * z,
    ),
    h: Math.max(
      0,
      box.h -
        (box.border.top + box.border.bottom + box.padding.top + box.padding.bottom) * z,
    ),
  };
  // The breadcrumb bar and the size pill sit 10px clear of the box and
  // only on free sides (see crumbPlacement); when no side is clean they
  // park together in one HUD bar clear of the rulers.
  const placement = crumbPlacement({
    boxY: marginBox.y,
    boxH: marginBox.h,
    panelHeight: box.panelHeight,
    aboveFree: box.chipsAboveFree,
    belowFree: box.chipsBelowFree,
  });
  const { crumbTop, pillTop } = placement;
  const ancestors = selection?.ancestors ?? [];
  const crumbs =
    ancestors.length > 4
      ? [
          ancestors[0],
          { element: ancestors[0].element, label: "…" },
          ...ancestors.slice(-2),
        ]
      : ancestors;
  // One calm row of walk-up buttons with quiet separators: the current
  // element reads strongest, ancestors sit back. Used inline and in the HUD.
  const renderCrumbs = () =>
    crumbs.map((crumb, i) => (
      <span key={`${crumb.label}-${i}`} className="flex items-center gap-0.5">
        {i > 0 && (
          <span
            aria-hidden="true"
            className="text-[10px] leading-none text-muted-foreground/50"
          >
            /
          </span>
        )}
        <button
          type="button"
          tabIndex={-1}
          className={cn(
            "max-w-36 truncate rounded-full px-1.5 py-0.5 font-mono text-[10px] leading-tight transition-colors hover:bg-tint hover:text-foreground",
            i === crumbs.length - 1 ? "text-foreground" : "text-muted-foreground",
          )}
          onClick={() => onPin(crumb.element)}
        >
          {crumb.label}
        </button>
      </span>
    ));
  const sizeText = `${Math.round(box.cssWidth)} × ${Math.round(box.cssHeight)}`;

  const rulerLabels = Array.from({ length: 17 }, (_, i) => i * 100);

  const padLabel = (side: PaddingSide) => {
    const value = box.padding[side];
    if (value <= 0) {
      return null;
    }
    // No text chip inside cramped bands: it would cover the element's
    // own content (see bandLabelVisible). The band stays shaded.
    if (
      !bandLabelVisible({
        thicknessVisual: value * z,
        contentW: content.w,
        contentH: content.h,
      })
    ) {
      return null;
    }
    const label = `${Math.round(value)}px`;
    switch (side) {
      case "top":
        return labelChip(
          label,
          {
            left: box.x + box.w / 2,
            top: box.y + box.border.top * z + 1,
            transform: "translateX(-50%)",
          },
          "brand",
        );
      case "bottom":
        return labelChip(
          label,
          {
            left: box.x + box.w / 2,
            top: box.y + box.h - box.border.bottom * z - 1,
            transform: "translate(-50%, -100%)",
          },
          "brand",
        );
      case "left":
        return labelChip(
          label,
          {
            left: box.x + box.border.left * z + 1,
            top: box.y + box.h / 2,
            transform: "translateY(-50%)",
          },
          "brand",
        );
      case "right":
        return labelChip(
          label,
          {
            left: box.x + box.w - box.border.right * z - 1,
            top: box.y + box.h / 2,
            transform: "translate(-100%, -50%)",
          },
          "brand",
        );
    }
  };

  const marginLabel = (side: PaddingSide) => {
    const value = box.margin[side];
    if (value <= 0) {
      return null;
    }
    if (
      !bandLabelVisible({
        thicknessVisual: value * z,
        contentW: content.w,
        contentH: content.h,
      })
    ) {
      return null;
    }
    const label = `${Math.round(value)}px`;
    switch (side) {
      case "top":
        return labelChip(
          label,
          {
            left: box.x + box.w / 2,
            top: box.y - box.margin.top * z + 1,
            transform: "translateX(-50%)",
          },
          "muted",
        );
      case "bottom":
        return labelChip(
          label,
          {
            left: box.x + box.w / 2,
            top: box.y + box.h + box.margin.bottom * z - 1,
            transform: "translate(-50%, -100%)",
          },
          "muted",
        );
      case "left":
        return labelChip(
          label,
          {
            left: box.x - box.margin.left * z + 1,
            top: box.y + box.h / 2,
            transform: "translateY(-50%)",
          },
          "muted",
        );
      case "right":
        return labelChip(
          label,
          {
            left: box.x + box.w + box.margin.right * z - 1,
            top: box.y + box.h / 2,
            transform: "translate(-100%, -50%)",
          },
          "muted",
        );
    }
  };

  const paddingZone = (side: PaddingSide) => {
    const t = Math.max(8, box.padding.top * z);
    const r = Math.max(8, box.padding.right * z);
    const b = Math.max(8, box.padding.bottom * z);
    const l = Math.max(8, box.padding.left * z);
    const base: React.CSSProperties = {
      position: "absolute",
      touchAction: "none",
    };
    const cursor = side === "top" || side === "bottom" ? "ns-resize" : "ew-resize";
    const style: React.CSSProperties =
      side === "top"
        ? { ...base, left: box.x, top: box.y, width: box.w, height: t, cursor }
        : side === "bottom"
          ? {
              ...base,
              left: box.x,
              top: box.y + box.h - b,
              width: box.w,
              height: b,
              cursor,
            }
          : side === "left"
            ? { ...base, left: box.x, top: box.y, width: l, height: box.h, cursor }
            : {
                ...base,
                left: box.x + box.w - r,
                top: box.y,
                width: r,
                height: box.h,
                cursor,
              };
    if (box.padding[side] <= 0) {
      return null;
    }
    return (
      <div
        key={side}
        data-inspect-zone={side}
        className="pointer-events-auto absolute"
        style={style}
        onPointerDown={onStartPadding(side)}
        onPointerMove={onMove}
        onPointerUp={onEnd}
        onDoubleClick={onResetTarget}
      />
    );
  };

  return (
    <div
      data-inspect="root"
      className="pointer-events-none absolute inset-0 z-30 select-none"
    >
      {/* Rulers: 24px thick, numbers clear of the ticks at the edge. */}
      <div className="pg-ruler-x pointer-events-none absolute top-0 right-0 left-6 h-6 overflow-hidden border-b border-border bg-surface/90">
        {rulerLabels.map((v) => (
          <span
            key={v}
            className="absolute bottom-2.5 font-mono text-[9px] leading-none text-muted-foreground tabular-nums"
            style={{ left: v * z + 4 }}
          >
            {v}
          </span>
        ))}
        <div
          className="absolute bottom-0 h-[3px] bg-brand"
          style={{ left: Math.max(0, box.x - RULER_PX), width: box.w }}
        />
      </div>
      <div className="pg-ruler-y pointer-events-none absolute top-6 bottom-0 left-0 w-6 overflow-hidden border-r border-border bg-surface/90">
        {rulerLabels.map((v) => (
          <span
            key={v}
            className="absolute left-2 font-mono text-[9px] leading-none text-muted-foreground tabular-nums"
            style={{ top: v * z + 4, writingMode: "vertical-rl" }}
          >
            {v}
          </span>
        ))}
        <div
          className="absolute left-0 w-[3px] bg-brand"
          style={{ top: Math.max(0, box.y - RULER_PX), height: box.h }}
        />
      </div>
      <div className="pointer-events-none absolute top-0 left-0 size-6 border-r border-b border-border bg-surface" />

      {/* Box model bands */}
      <div
        className="pointer-events-none absolute border border-dashed border-brand/50"
        style={{
          left: marginBox.x,
          top: marginBox.y,
          width: marginBox.w,
          height: marginBox.h,
        }}
      />
      <div
        className="pointer-events-none absolute bg-brand/15"
        style={{ left: box.x, top: box.y, width: box.w, height: box.h }}
      />
      <div
        className="pointer-events-none absolute border border-brand"
        style={{ left: content.x, top: content.y, width: content.w, height: content.h }}
      />
      {padLabel("top")}
      {padLabel("right")}
      {padLabel("bottom")}
      {padLabel("left")}
      {marginLabel("top")}
      {marginLabel("right")}
      {marginLabel("bottom")}
      {marginLabel("left")}
      {box.gap && content.w >= 160 && content.h >= 56 && (
        <span
          className="pointer-events-none absolute rounded-md bg-foreground px-1 py-px font-mono text-[9px] leading-tight text-background tabular-nums"
          style={{ left: content.x + 3, top: content.y + 3 }}
        >
          gap {Math.round(box.gap.row)}×{Math.round(box.gap.col)}
        </span>
      )}

      {/* Size readout + breadcrumb walk-up. Inline they keep clear rows
          around the box on free sides only; when no side is clean both
          park together in one calm HUD bar clear of the rulers, instead
          of the pill straddling a neighbouring label. */}
      {placement.mode === "hud" && placement.hudTop !== null ? (
        <div
          data-inspect="hud"
          className="pointer-events-auto absolute flex max-w-[calc(100%-4rem)] items-center gap-1 overflow-hidden rounded-full border border-border bg-surface-raised/95 py-1 pr-2.5 pl-2 shadow-[0_2px_8px_rgba(0,0,0,0.12)]"
          style={{ left: RULER_PX + RULER_CLEARANCE, top: placement.hudTop }}
        >
          {ancestors.length > 1 && renderCrumbs()}
          {ancestors.length > 1 && (
            <span aria-hidden="true" className="mx-1 h-3 w-px shrink-0 bg-border" />
          )}
          <span
            data-inspect="size-pill"
            className="shrink-0 rounded-full bg-foreground px-2 py-0.5 font-mono text-[10px] leading-tight text-background tabular-nums"
          >
            {sizeText}
          </span>
        </div>
      ) : (
        <>
          <span
            data-inspect="size-pill"
            className="pointer-events-none absolute rounded-full bg-foreground px-2 py-0.5 font-mono text-[10px] leading-tight text-background tabular-nums"
            style={{
              left: box.x + box.w / 2,
              top: pillTop,
              transform: "translateX(-50%)",
            }}
          >
            {sizeText}
          </span>
          {ancestors.length > 1 && (
            <div
              data-inspect="crumbs"
              className="pointer-events-auto absolute flex max-w-[70%] items-center gap-0.5 overflow-hidden rounded-full border border-border bg-surface-raised/95 px-1.5 py-0.5 shadow-[0_2px_8px_rgba(0,0,0,0.12)]"
              style={{
                left: Math.max(RULER_PX + RULER_CLEARANCE, marginBox.x),
                top: crumbTop,
              }}
            >
              {renderCrumbs()}
            </div>
          )}
        </>
      )}

      {/* Padding grab zones */}
      {paddingZone("top")}
      {paddingZone("right")}
      {paddingZone("bottom")}
      {paddingZone("left")}

      {/* Resize handles */}
      {EDGES.map(({ edge, cursor, dx, dy }) => {
        const pos = edgePosition(edge, box);
        return (
          <div
            key={edge}
            data-inspect-handle={edge}
            className="pointer-events-auto absolute size-2 rounded-[3px] border border-surface-inset bg-brand"
            style={{
              left: pos.x + dx - 4,
              top: pos.y + dy - 4,
              cursor,
              touchAction: "none",
            }}
            onPointerDown={onStartResize(edge)}
            onPointerMove={onMove}
            onPointerUp={onEnd}
            onDoubleClick={onResetTarget}
          />
        );
      })}
    </div>
  );
}
