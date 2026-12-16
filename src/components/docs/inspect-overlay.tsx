"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type {
  MouseEvent as ReactMouseEvent,
  PointerEvent as ReactPointerEvent,
  RefObject,
} from "react";
import {
  RULER_CLEARANCE,
  RULER_PX,
  boxFromRects,
  crumbPlacement,
  overrideClasses,
  paddingOverride,
  resizeOverride,
} from "@/lib/inspect-box";
import type { BoxOverride, Edge, PaddingSide, ShadowPreset } from "@/lib/inspect-box";
import { cn } from "@/lib/utils";
import { asElement } from "./canvas-types";

const SHADOW_CSS: Record<ShadowPreset, string> = {
  none: "none",
  sm: "0 1px 2px rgba(0, 0, 0, 0.08)",
  md: "0 4px 12px rgba(0, 0, 0, 0.12)",
  lg: "0 12px 28px rgba(0, 0, 0, 0.18)",
};

export type SizePatch = {
  width?: number;
  height?: number;
  paddingTop?: number;
  paddingRight?: number;
  paddingBottom?: number;
  paddingLeft?: number;
  borderRadius?: number;
  opacity?: number;
  gap?: number;
  backgroundColor?: string;
  color?: string;
  fontSize?: number;
  fontWeight?: number;
  borderWidth?: number;
  borderColor?: string;
  shadow?: ShadowPreset;
  hidden?: boolean;
  text?: string;
};

export type InspectSelection = {
  element: Element;
  label: string;
  pathKey: string;
  isTextCapable: boolean;
  isLayoutContainer: boolean;
  width: number;
  height: number;
  padding: { top: number; right: number; bottom: number; left: number };
  borderRadius: number;
  opacity: number;
  gap: number | null;
  backgroundColor: string;
  color: string;
  fontSize: number;
  fontWeight: number;
  borderWidth: number;
  borderColor: string;
  shadow: ShadowPreset | "";
  hidden: boolean;
  editableText: string | null;
  hasOverrides: boolean;
  ancestors: Array<{ element: Element; label: string }>;
};

type Sides = { top: number; right: number; bottom: number; left: number };

type DragBox = {
  x: number;
  y: number;
  w: number;
  h: number;
  cssWidth: number;
  cssHeight: number;
  zoom: number;
  panelHeight: number;
  padding: Sides;
  margin: Sides;
  activeEdge: Edge | null;
  activeSide: PaddingSide | null;
};

const TEXT_CAPABLE_TAGS = new Set([
  "p",
  "span",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "label",
  "button",
  "a",
  "input",
  "textarea",
  "select",
  "code",
  "pre",
  "li",
  "td",
  "th",
  "time",
  "strong",
  "em",
  "small",
  "dt",
  "dd",
]);

function leafTextOf(el: Element): string | null {
  if (el.children.length > 0) {
    return null;
  }
  const tag = el.tagName.toLowerCase();
  if (tag === "svg" || tag === "input" || tag === "textarea" || tag === "img") {
    return null;
  }
  const text = el.textContent ?? "";
  return text.trim().length > 0 ? text : null;
}

const px = (value: string) => {
  const n = Number.parseFloat(value);
  return Number.isFinite(n) ? n : 0;
};

function sides(cs: CSSStyleDeclaration, kind: "padding" | "margin"): Sides {
  const get = (side: string) => px(cs.getPropertyValue(`${kind}-${side}`));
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
  const tag = el.tagName.toLowerCase();
  const cls = typeof el.className === "string" ? el.className.trim().split(/\s+/)[0] : "";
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

const VISUAL_CLASS_RE = /(?:^|\s)(?:bg-|border(?:-|\s|$)|shadow|ring-)/;

function hasDirectText(el: Element): boolean {
  for (const node of el.childNodes) {
    if (node.nodeType === 3 && node.textContent?.trim()) {
      return true;
    }
  }
  return false;
}

function isInvisibleLayoutWrapper(el: Element): boolean {
  if (SURFACE_TAGS.has(el.tagName.toLowerCase())) {
    return false;
  }
  if (el.closest("button, a") || hasDirectText(el)) {
    return false;
  }
  const cls = typeof el.className === "string" ? el.className : "";
  if (VISUAL_CLASS_RE.test(cls)) {
    return false;
  }
  const cs = getComputedStyle(el);
  if (cs.backgroundColor !== "transparent" && cs.backgroundColor !== "rgba(0, 0, 0, 0)") {
    return false;
  }
  if (cs.backgroundImage !== "none" || cs.boxShadow !== "none") {
    return false;
  }
  return (
    px(cs.borderTopWidth) === 0 &&
    px(cs.borderRightWidth) === 0 &&
    px(cs.borderBottomWidth) === 0 &&
    px(cs.borderLeftWidth) === 0
  );
}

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

const EDGES: Array<{ edge: Edge; cursor: string; left: string; top: string }> = [
  { edge: "nw", cursor: "nwse-resize", left: "0%", top: "0%" },
  { edge: "n", cursor: "ns-resize", left: "50%", top: "0%" },
  { edge: "ne", cursor: "nesw-resize", left: "100%", top: "0%" },
  { edge: "e", cursor: "ew-resize", left: "100%", top: "50%" },
  { edge: "se", cursor: "nwse-resize", left: "100%", top: "100%" },
  { edge: "s", cursor: "ns-resize", left: "50%", top: "100%" },
  { edge: "sw", cursor: "nesw-resize", left: "0%", top: "100%" },
  { edge: "w", cursor: "ew-resize", left: "0%", top: "50%" },
];

/**
 * Lightweight, Figma/OpenPencil-inspired element selector & box inspector:
 * - Hover highlights run 100% imperatively via DOM refs (0 React re-renders).
 * - Selection never fills the element with translucent blue; it uses a crisp
 *   outer 1.5px hairline so colors/shadows/typography remain 100% readable.
 * - Handles & spacing bands only appear in Inspect mode (V) or during edge drags.
 * - Clean Preview mode automatically fades the selection hairline while the user
 *   scrubs sliders or picks colors in the Right Inspector.
 */
export function useInspectOverlay({
  panelRef,
  demoRef,
  inspectMode,
  canvasScaleRef,
  rulerZoom = 1,
  showRulers = false,
  cleanPreview = false,
}: {
  panelRef: RefObject<Element | null>;
  demoRef: RefObject<Element | null>;
  inspectMode: boolean;
  canvasScaleRef: RefObject<number>;
  rulerZoom?: number;
  showRulers?: boolean;
  cleanPreview?: boolean;
}) {
  const overridesRef = useRef(new Map<Element, BoxOverride>());
  const originalTextRef = useRef(new Map<Element, string>());
  const [overriddenElements, setOverriddenElements] = useState<ReadonlySet<Element>>(
    () => new Set(),
  );
  const [hiddenElements, setHiddenElements] = useState<ReadonlySet<Element>>(
    () => new Set(),
  );
  const [pinnedEl, setPinnedEl] = useState<Element | null>(null);
  const [selection, setSelection] = useState<InspectSelection | null>(null);
  const [tweaks, setTweaks] = useState<Array<{ path: string; classes: Array<string> }>>(
    [],
  );
  const [dragBox, setDragBox] = useState<DragBox | null>(null);

  // Imperative DOM refs for zero-render hover & selection geometry.
  const hoverNodeRef = useRef<HTMLDivElement>(null);
  const hoverLabelRef = useRef<HTMLSpanElement>(null);
  const hoverElRef = useRef<Element | null>(null);
  const selOutlineRef = useRef<HTMLDivElement>(null);
  const selPillRef = useRef<HTMLSpanElement>(null);
  const pinnedRef = useRef<Element | null>(null);
  const selectionRef = useRef<InspectSelection | null>(null);
  const dragRef = useRef<DragState | null>(null);
  const tweaksKeyRef = useRef("");
  const tweaksTimerRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  const syncTimerRef = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    pinnedRef.current = pinnedEl;
  }, [pinnedEl]);

  const paintHoverBox = useCallback(
    (el: Element | null) => {
      const box = hoverNodeRef.current;
      const panel = panelRef.current;
      if (!box) {
        return;
      }
      if (!el || !panel || !el.isConnected || el === pinnedRef.current) {
        box.style.opacity = "0";
        return;
      }
      const rect = el.getBoundingClientRect();
      if (rect.width < 1 || rect.height < 1) {
        box.style.opacity = "0";
        return;
      }
      const panelRect = panel.getBoundingClientRect();
      box.style.transform = `translate3d(${rect.left - panelRect.left}px, ${rect.top - panelRect.top}px, 0)`;
      box.style.width = `${rect.width}px`;
      box.style.height = `${rect.height}px`;
      box.style.opacity = "1";
      if (hoverLabelRef.current) {
        hoverLabelRef.current.textContent = elementLabel(el);
      }
    },
    [panelRef],
  );

  const paintSelectionBox = useCallback(() => {
    const el = pinnedRef.current;
    const panel = panelRef.current;
    const outline = selOutlineRef.current;
    if (!outline) {
      return;
    }
    if (!el || !panel || !el.isConnected) {
      outline.style.opacity = "0";
      outline.style.pointerEvents = "none";
      return;
    }
    const ov = overridesRef.current.get(el);
    if (ov?.hidden) {
      outline.style.opacity = "0";
      outline.style.pointerEvents = "none";
      return;
    }
    const rect = el.getBoundingClientRect();
    if (rect.width < 1 || rect.height < 1) {
      outline.style.opacity = "0";
      outline.style.pointerEvents = "none";
      return;
    }
    const panelRect = panel.getBoundingClientRect();
    const x = rect.left - panelRect.left;
    const y = rect.top - panelRect.top;
    // Offset outer hairline by 2px so borders/radii remain completely crisp inside.
    outline.style.transform = `translate3d(${x - 2}px, ${y - 2}px, 0)`;
    outline.style.width = `${rect.width + 4}px`;
    outline.style.height = `${rect.height + 4}px`;
    outline.style.opacity = "1";

    if (selPillRef.current) {
      const demo = demoRef.current;
      const cssZoom = demo
        ? Number.parseFloat(getComputedStyle(demo).getPropertyValue("zoom")) || 1
        : 1;
      const scale = canvasScaleRef.current > 0 ? canvasScaleRef.current : 1;
      const z = cssZoom * scale;
      selPillRef.current.textContent = `${Math.round(rect.width / z)} × ${Math.round(rect.height / z)}`;
    }
  }, [panelRef, demoRef, canvasScaleRef]);

  const flushTweaks = useCallback(() => {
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
      setOverriddenElements(
        new Set([...overridesRef.current.keys(), ...originalTextRef.current.keys()]),
      );
      const hiddenSet = new Set<Element>();
      for (const [el, ov] of overridesRef.current) {
        if (ov.hidden) {
          hiddenSet.add(el);
        }
      }
      setHiddenElements(hiddenSet);
    }
  }, [demoRef]);

  const scheduleTweaks = useCallback(() => {
    if (tweaksTimerRef.current) {
      clearTimeout(tweaksTimerRef.current);
    }
    tweaksTimerRef.current = setTimeout(flushTweaks, 120);
  }, [flushTweaks]);

  const readSelectionSnapshot = useCallback(
    (el: Element): InspectSelection | null => {
      const demo = demoRef.current;
      if (!demo || !el.isConnected) {
        return null;
      }
      const ov = overridesRef.current.get(el);
      const isHidden = ov?.hidden === true;
      const rect = el.getBoundingClientRect();
      const cssZoom =
        Number.parseFloat(getComputedStyle(demo).getPropertyValue("zoom")) || 1;
      const scale = canvasScaleRef.current > 0 ? canvasScaleRef.current : 1;
      const zoom = cssZoom * scale;
      const cs = getComputedStyle(el);
      const padding = sides(cs, "padding");
      const display = cs.display;
      const rowGap = px(cs.rowGap);
      const colGap = px(cs.columnGap);
      const isLayoutContainer = display.includes("flex") || display.includes("grid");
      const borderRadius = Math.round(px(cs.borderTopLeftRadius));
      const rawOpacity = Number.parseFloat(cs.opacity);
      const opacity = Number.isFinite(rawOpacity) ? Math.round(rawOpacity * 100) : 100;
      const fontSize = Math.round(px(cs.fontSize)) || 13;
      const fontWeight = Number.parseInt(cs.fontWeight, 10) || 400;
      const borderWidth = Math.round(px(cs.borderTopWidth));
      const chain = ancestorChain(el, demo);
      const editableText = leafTextOf(el);
      const tag = el.tagName.toLowerCase();
      const isTextCapable =
        editableText !== null || TEXT_CAPABLE_TAGS.has(tag) || hasDirectText(el);

      return {
        element: el,
        label: elementLabel(el),
        pathKey: chain.map((c) => c.label).join(" > "),
        isTextCapable,
        isLayoutContainer,
        width: rect.width > 0 ? Math.round(rect.width / zoom) : (ov?.width ?? 0),
        height: rect.height > 0 ? Math.round(rect.height / zoom) : (ov?.height ?? 0),
        padding: {
          top: Math.round(padding.top),
          right: Math.round(padding.right),
          bottom: Math.round(padding.bottom),
          left: Math.round(padding.left),
        },
        borderRadius: ov?.borderRadius ?? borderRadius,
        opacity: ov?.opacity ?? opacity,
        gap: isLayoutContainer ? Math.round(Math.max(rowGap, colGap)) : null,
        backgroundColor: ov?.backgroundColor ?? "",
        color: ov?.color ?? "",
        fontSize: ov?.fontSize ?? fontSize,
        fontWeight: ov?.fontWeight ?? fontWeight,
        borderWidth: ov?.borderWidth ?? borderWidth,
        borderColor: ov?.borderColor ?? "",
        shadow: ov?.shadow ?? "",
        hidden: isHidden,
        editableText,
        hasOverrides: overridesRef.current.has(el) || originalTextRef.current.has(el),
        ancestors: chain,
      };
    },
    [demoRef, canvasScaleRef],
  );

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
    if (patch.borderRadius !== undefined) {
      style.borderRadius = `${patch.borderRadius}px`;
    }
    if (patch.opacity !== undefined) {
      style.opacity = `${patch.opacity / 100}`;
    }
    if (patch.gap !== undefined) {
      style.gap = `${patch.gap}px`;
    }
    if (patch.backgroundColor !== undefined) {
      style.backgroundColor = patch.backgroundColor;
    }
    if (patch.color !== undefined) {
      style.color = patch.color;
    }
    if (patch.fontSize !== undefined) {
      style.fontSize = `${patch.fontSize}px`;
    }
    if (patch.fontWeight !== undefined) {
      style.fontWeight = String(patch.fontWeight);
    }
    if (patch.borderWidth !== undefined) {
      style.borderWidth = `${patch.borderWidth}px`;
      style.borderStyle = patch.borderWidth > 0 ? "solid" : "none";
      if (patch.borderWidth > 0 && !style.borderColor) {
        style.borderColor = "var(--border)";
      }
    }
    if (patch.borderColor !== undefined) {
      style.borderColor = patch.borderColor;
      if (patch.borderColor && !style.borderWidth) {
        style.borderWidth = "1px";
        style.borderStyle = "solid";
      }
    }
    if (patch.shadow !== undefined) {
      style.boxShadow = SHADOW_CSS[patch.shadow];
    }
    if (patch.hidden !== undefined) {
      style.display = patch.hidden ? "none" : "";
    }
  }, []);

  const setOverride = useCallback(
    (el: Element, patch: BoxOverride, immediate = false) => {
      const merged: BoxOverride = { ...overridesRef.current.get(el), ...patch };
      if (patch.hidden === false) {
        delete merged.hidden;
      }
      if (patch.backgroundColor === "") {
        delete merged.backgroundColor;
      }
      if (patch.color === "") {
        delete merged.color;
      }
      if (patch.borderColor === "") {
        delete merged.borderColor;
      }
      overridesRef.current.set(el, merged);
      applyToElement(el, patch);
      if (immediate) {
        flushTweaks();
      } else {
        scheduleTweaks();
      }
    },
    [applyToElement, flushTweaks, scheduleTweaks],
  );

  const clearElementStyles = useCallback((el: Element) => {
    const style = styleOf(el);
    if (style) {
      style.width = "";
      style.height = "";
      style.paddingTop = "";
      style.paddingRight = "";
      style.paddingBottom = "";
      style.paddingLeft = "";
      style.marginLeft = "";
      style.marginTop = "";
      style.borderRadius = "";
      style.opacity = "";
      style.gap = "";
      style.backgroundColor = "";
      style.color = "";
      style.fontSize = "";
      style.fontWeight = "";
      style.borderWidth = "";
      style.borderStyle = "";
      style.borderColor = "";
      style.boxShadow = "";
      style.display = "";
    }
    const origText = originalTextRef.current.get(el);
    if (origText !== undefined) {
      el.textContent = origText;
      originalTextRef.current.delete(el);
    }
  }, []);

  const clearElement = useCallback(
    (el: Element) => {
      overridesRef.current.delete(el);
      clearElementStyles(el);
      flushTweaks();
      const next = readSelectionSnapshot(el);
      selectionRef.current = next;
      setSelection(next);
      requestAnimationFrame(paintSelectionBox);
    },
    [clearElementStyles, flushTweaks, readSelectionSnapshot, paintSelectionBox],
  );

  const clearAll = useCallback(() => {
    for (const el of overridesRef.current.keys()) {
      clearElementStyles(el);
    }
    for (const el of originalTextRef.current.keys()) {
      clearElementStyles(el);
    }
    overridesRef.current.clear();
    originalTextRef.current.clear();
    tweaksKeyRef.current = "";
    setTweaks([]);
    setOverriddenElements(new Set());
    setHiddenElements(new Set());
    selectionRef.current = null;
    pinnedRef.current = null;
    setPinnedEl(null);
    setSelection(null);
    setDragBox(null);
    paintHoverBox(null);
    requestAnimationFrame(paintSelectionBox);
  }, [clearElementStyles, paintHoverBox, paintSelectionBox]);

  const repositionRafRef = useRef(0);
  const reposition = useCallback(() => {
    if (repositionRafRef.current) {
      return;
    }
    repositionRafRef.current = requestAnimationFrame(() => {
      repositionRafRef.current = 0;
      paintSelectionBox();
      if (hoverElRef.current) {
        paintHoverBox(hoverElRef.current);
      }
    });
  }, [paintSelectionBox, paintHoverBox]);

  useEffect(
    () => () => {
      if (repositionRafRef.current) {
        cancelAnimationFrame(repositionRafRef.current);
      }
      if (tweaksTimerRef.current) {
        clearTimeout(tweaksTimerRef.current);
      }
      if (syncTimerRef.current) {
        clearTimeout(syncTimerRef.current);
      }
    },
    [],
  );

  // When pinned element changes or resizes, snapshot once and track outline via ResizeObserver.
  useEffect(() => {
    if (!pinnedEl) {
      paintSelectionBox();
      return;
    }
    const raf = requestAnimationFrame(() => {
      paintSelectionBox();
      const snap = readSelectionSnapshot(pinnedEl);
      selectionRef.current = snap;
      setSelection(snap);
    });
    const observer = new ResizeObserver(reposition);
    observer.observe(pinnedEl);
    if (panelRef.current) {
      observer.observe(panelRef.current);
    }
    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
    };
  }, [pinnedEl, panelRef, readSelectionSnapshot, paintSelectionBox, reposition]);

  // Imperative hover hit-test (0 React renders).
  const hoverRafRef = useRef(0);
  const hoverPointRef = useRef<{ x: number; y: number } | null>(null);
  const onHoverMove = useCallback(
    (event: ReactPointerEvent) => {
      if (!inspectMode || dragRef.current) {
        return;
      }
      hoverPointRef.current = { x: event.clientX, y: event.clientY };
      if (hoverRafRef.current) {
        return;
      }
      hoverRafRef.current = requestAnimationFrame(() => {
        hoverRafRef.current = 0;
        const point = hoverPointRef.current;
        if (!point) {
          return;
        }
        const demo = demoRef.current;
        const el = document.elementFromPoint(point.x, point.y);
        if (el?.closest("[data-inspect]")) {
          return;
        }
        const next = demo && el && demo.contains(el) ? hoverTargetFrom(el, demo) : null;
        if (next !== hoverElRef.current) {
          hoverElRef.current = next;
          paintHoverBox(next);
        }
      });
    },
    [inspectMode, demoRef, paintHoverBox],
  );

  useEffect(
    () => () => {
      if (hoverRafRef.current) {
        cancelAnimationFrame(hoverRafRef.current);
      }
    },
    [],
  );

  const onHoverLeave = useCallback(() => {
    if (hoverElRef.current) {
      hoverElRef.current = null;
      paintHoverBox(null);
    }
  }, [paintHoverBox]);

  const setExternalHover = useCallback(
    (el: Element | null) => {
      hoverElRef.current = el;
      paintHoverBox(el);
    },
    [paintHoverBox],
  );

  const selectElement = useCallback(
    (el: Element | null) => {
      pinnedRef.current = el;
      setPinnedEl(el);
      if (!el) {
        selectionRef.current = null;
        setSelection(null);
      }
      hoverElRef.current = null;
      paintHoverBox(null);
    },
    [paintHoverBox],
  );

  const onStageClickCapture = useCallback(
    (event: ReactMouseEvent) => {
      if (!inspectMode) {
        return;
      }
      const el = asElement(event.target);
      if (
        !el ||
        el.closest("[data-inspect]") ||
        el.closest("[data-canvas-controls]") ||
        el.closest("[data-testid='canvas-toolbar']")
      ) {
        return;
      }
      const demo = demoRef.current;
      if (!demo || !demo.contains(el)) {
        selectElement(null);
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      selectElement(hoverTargetFrom(el, demo));
    },
    [inspectMode, demoRef, selectElement],
  );

  useEffect(() => {
    if (!pinnedEl) {
      return;
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        selectElement(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [pinnedEl, selectElement]);

  // Measure live DragBox only when edge-dragging in Inspect mode.
  const measureDragBox = useCallback(
    (
      el: Element,
      activeEdge: Edge | null,
      activeSide: PaddingSide | null,
    ): DragBox | null => {
      const panel = panelRef.current;
      const demo = demoRef.current;
      if (!panel || !demo || !el.isConnected) {
        return null;
      }
      const rect = el.getBoundingClientRect();
      const panelRect = panel.getBoundingClientRect();
      const cssZoom =
        Number.parseFloat(getComputedStyle(demo).getPropertyValue("zoom")) || 1;
      const zoom = cssZoom * (canvasScaleRef.current > 0 ? canvasScaleRef.current : 1);
      const cs = getComputedStyle(el);
      return {
        ...boxFromRects(rect, panelRect, zoom),
        panelHeight: panelRect.height,
        padding: sides(cs, "padding"),
        margin: sides(cs, "margin"),
        activeEdge,
        activeSide,
      };
    },
    [panelRef, demoRef, canvasScaleRef],
  );

  const startDrag =
    (kind: DragState["kind"], edge: Edge | null, side: PaddingSide | null) =>
    (event: ReactPointerEvent<HTMLElement>) => {
      const el = pinnedRef.current;
      if (!el) {
        return;
      }
      const measured = measureDragBox(el, edge, side);
      if (!measured) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      event.currentTarget.setPointerCapture(event.pointerId);
      setDragBox(measured);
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
      const sign = drag.side === "left" ? -1 : 1;
      setOverride(
        drag.el,
        paddingOverride(start, drag.side, sign * delta, event.shiftKey),
      );
    }
    paintSelectionBox();
    setDragBox(measureDragBox(drag.el, drag.edge, drag.side));
  };

  const endDrag = () => {
    const drag = dragRef.current;
    dragRef.current = null;
    setDragBox(null);
    if (drag) {
      flushTweaks();
      const next = readSelectionSnapshot(drag.el);
      selectionRef.current = next;
      setSelection(next);
    }
  };

  /**
   * High-speed property customization: writes inline style immediately without
   * triggering expensive synchronous getComputedStyle/React roundtrips per slider tick.
   */
  const patchSelection = useCallback(
    (patch: SizePatch) => {
      const el = pinnedRef.current;
      if (!el) {
        return;
      }
      const { text, ...stylePatch } = patch;
      if (text !== undefined) {
        if (!originalTextRef.current.has(el)) {
          originalTextRef.current.set(el, el.textContent ?? "");
        }
        el.textContent = text;
        scheduleTweaks();
      }
      if (Object.keys(stylePatch).length > 0) {
        const immediate =
          stylePatch.hidden !== undefined ||
          stylePatch.shadow !== undefined ||
          stylePatch.backgroundColor !== undefined ||
          stylePatch.color !== undefined ||
          stylePatch.fontWeight !== undefined;
        setOverride(el, stylePatch, immediate);
      }
      reposition();
      // Keep selection state synchronized cleanly after burst edits settle.
      if (syncTimerRef.current) {
        clearTimeout(syncTimerRef.current);
      }
      syncTimerRef.current = setTimeout(() => {
        if (pinnedRef.current === el) {
          const next = readSelectionSnapshot(el);
          selectionRef.current = next;
          setSelection(next);
        }
      }, 90);
    },
    [setOverride, scheduleTweaks, reposition, readSelectionSnapshot],
  );

  const toggleHidden = useCallback(
    (el: Element) => {
      const current = overridesRef.current.get(el)?.hidden === true;
      setOverride(el, { hidden: !current }, true);
      if (pinnedRef.current === el) {
        const next = readSelectionSnapshot(el);
        selectionRef.current = next;
        setSelection(next);
      }
      reposition();
    },
    [setOverride, readSelectionSnapshot, reposition],
  );

  const resetSelection = useCallback(() => {
    const el = pinnedRef.current;
    if (el) {
      clearElement(el);
    }
  }, [clearElement]);

  const rulerLabels = Array.from({ length: 17 }, (_, i) => i * 100);
  const showHandles =
    inspectMode && !cleanPreview && Boolean(pinnedEl) && !selection?.hidden;

  const node = (
    <div
      data-inspect="root"
      className="pointer-events-none absolute inset-0 z-25 select-none"
    >
      {/* Lightweight imperative hover outline (never covers interior content) */}
      <div
        ref={hoverNodeRef}
        style={{ opacity: 0 }}
        className="pointer-events-none absolute top-0 left-0 rounded-[2px] border border-brand/75 transition-opacity duration-75"
      >
        <span
          ref={hoverLabelRef}
          className="absolute -top-5 left-0 rounded bg-brand px-1.5 py-px font-mono text-[9px] leading-tight whitespace-nowrap text-brand-foreground"
        />
      </div>

      {/* Crisp outer perimeter selection frame (zero interior tint/blur!) */}
      <div
        ref={selOutlineRef}
        style={{ opacity: 0 }}
        className={cn(
          "pointer-events-none absolute top-0 left-0 rounded-[3px] border-[1.5px] border-brand transition-opacity duration-100",
          cleanPreview && "opacity-0!",
        )}
      >
        {/* Tiny outside dimension chip */}
        <span
          ref={selPillRef}
          data-inspect="size-pill"
          className="pointer-events-none absolute -top-5 left-0 rounded bg-brand px-1.5 py-px font-mono text-[9px] leading-tight whitespace-nowrap text-brand-foreground tabular-nums"
        />

        {/* Resize corner/edge handles (Inspect tool V only) */}
        {showHandles &&
          EDGES.map(({ edge, cursor, left, top }) => (
            <div
              key={edge}
              data-inspect-handle={edge}
              style={{ left, top, cursor, touchAction: "none" }}
              onPointerDown={startDrag("resize", edge, null)}
              onPointerMove={moveDrag}
              onPointerUp={endDrag}
              onDoubleClick={resetSelection}
              className="pointer-events-auto absolute size-2 -translate-x-1/2 -translate-y-1/2 rounded-[2px] border-[1.5px] border-brand bg-background shadow-xs"
            />
          ))}

        {/* Padding grab strips along edges (Inspect tool V only; tint appears only while dragging) */}
        {showHandles && (
          <>
            <div
              data-inspect-zone="top"
              style={{ cursor: "ns-resize", touchAction: "none" }}
              onPointerDown={startDrag("padding", null, "top")}
              onPointerMove={moveDrag}
              onPointerUp={endDrag}
              className="pointer-events-auto absolute top-0 right-2 left-2 h-1.5"
            />
            <div
              data-inspect-zone="bottom"
              style={{ cursor: "ns-resize", touchAction: "none" }}
              onPointerDown={startDrag("padding", null, "bottom")}
              onPointerMove={moveDrag}
              onPointerUp={endDrag}
              className="pointer-events-auto absolute right-2 bottom-0 left-2 h-1.5"
            />
            <div
              data-inspect-zone="left"
              style={{ cursor: "ew-resize", touchAction: "none" }}
              onPointerDown={startDrag("padding", null, "left")}
              onPointerMove={moveDrag}
              onPointerUp={endDrag}
              className="pointer-events-auto absolute top-2 bottom-2 left-0 w-1.5"
            />
            <div
              data-inspect-zone="right"
              style={{ cursor: "ew-resize", touchAction: "none" }}
              onPointerDown={startDrag("padding", null, "right")}
              onPointerMove={moveDrag}
              onPointerUp={endDrag}
              className="pointer-events-auto absolute top-2 right-0 bottom-2 w-1.5"
            />
          </>
        )}
      </div>

      {/* Live padding/margin feedback only while actively dragging an edge/padding handle */}
      {dragBox && (
        <ActiveDragFeedback box={dragBox} selection={selection} onPin={selectElement} />
      )}

      {/* Rulers (only when Rulers toggle is active) */}
      {showRulers && (
        <>
          <div className="pg-ruler-x pointer-events-none absolute top-0 right-0 left-6 h-6 overflow-hidden border-b border-border bg-surface/90">
            {rulerLabels.map((v) => (
              <span
                key={v}
                className="absolute bottom-2.5 font-mono text-[9px] leading-none text-muted-foreground tabular-nums"
                style={{ left: v * rulerZoom + 4 }}
              >
                {v}
              </span>
            ))}
          </div>
          <div className="pg-ruler-y pointer-events-none absolute top-6 bottom-0 left-0 w-6 overflow-hidden border-r border-border bg-surface/90">
            {rulerLabels.map((v) => (
              <span
                key={v}
                className="absolute left-2 font-mono text-[9px] leading-none text-muted-foreground tabular-nums"
                style={{ top: v * rulerZoom + 4, writingMode: "vertical-rl" }}
              >
                {v}
              </span>
            ))}
          </div>
          <div className="pointer-events-none absolute top-0 left-0 size-6 border-r border-b border-border bg-surface" />
        </>
      )}
    </div>
  );

  return {
    node,
    selection,
    selectedElement: pinnedEl,
    overriddenElements,
    hiddenElements,
    selectElement,
    toggleHidden,
    setExternalHover,
    reposition,
    clearAll,
    clearElement,
    patchSelection,
    resetSelection,
    tweaks,
    onHoverMove,
    onHoverLeave,
    onStageClickCapture,
  };
}

function ActiveDragFeedback({
  box,
  selection,
  onPin,
}: {
  box: DragBox;
  selection: InspectSelection | null;
  onPin: (el: Element | null) => void;
}) {
  const z = box.zoom;
  const placement = crumbPlacement({
    boxY: box.y,
    boxH: box.h,
    panelHeight: box.panelHeight,
    aboveFree: box.y >= RULER_PX + 38,
    belowFree: box.y + box.h <= box.panelHeight - 76,
  });
  const label = box.activeSide
    ? `pad ${box.activeSide} ${Math.round(box.padding[box.activeSide])}px`
    : `${Math.round(box.cssWidth)} × ${Math.round(box.cssHeight)}`;

  return (
    <>
      {box.activeSide && (
        <div
          className="pointer-events-none absolute bg-brand/15"
          style={
            box.activeSide === "top"
              ? { left: box.x, top: box.y, width: box.w, height: box.padding.top * z }
              : box.activeSide === "bottom"
                ? {
                    left: box.x,
                    top: box.y + box.h - box.padding.bottom * z,
                    width: box.w,
                    height: box.padding.bottom * z,
                  }
                : box.activeSide === "left"
                  ? {
                      left: box.x,
                      top: box.y,
                      width: box.padding.left * z,
                      height: box.h,
                    }
                  : {
                      left: box.x + box.w - box.padding.right * z,
                      top: box.y,
                      width: box.padding.right * z,
                      height: box.h,
                    }
          }
        />
      )}
      <span
        className="pointer-events-none absolute rounded-full bg-foreground px-2 py-0.5 font-mono text-[10px] leading-tight text-background tabular-nums"
        style={{
          left: box.x + box.w / 2,
          top: placement.pillTop ?? Math.max(RULER_CLEARANCE, box.y + box.h + 8),
          transform: "translateX(-50%)",
        }}
      >
        {label}
      </span>
      {selection && selection.ancestors.length > 1 && (
        <div
          className="pointer-events-none absolute flex items-center gap-1 rounded-full bg-surface-raised px-2 py-0.5 font-mono text-[10px] text-muted-foreground shadow-sm"
          style={{
            left: Math.max(RULER_PX + RULER_CLEARANCE, box.x),
            top: placement.crumbTop,
          }}
        >
          {selection.ancestors.slice(-3).map((crumb, i) => (
            <button
              key={`${crumb.label}-${i}`}
              type="button"
              onClick={() => onPin(crumb.element)}
              className="truncate"
            >
              {crumb.label}
            </button>
          ))}
        </div>
      )}
    </>
  );
}
