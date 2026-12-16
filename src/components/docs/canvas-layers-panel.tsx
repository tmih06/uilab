"use client";

import {
  CaretDown,
  CaretLeft,
  CaretRight,
  CaretUpDown,
  CursorClick,
  Eye,
  EyeSlash,
  FrameCorners,
  Image as ImageIcon,
  Shapes,
  SquaresFour,
  Stack,
  TextT,
  Textbox,
} from "@phosphor-icons/react";
import { memo, useEffect, useRef, useState } from "react";
import type { RefObject } from "react";
import { Button, IconButton } from "@/components/ui/action-button";
import { Tooltip } from "@/components/ui/tooltip-hint";
import { openCommandMenu } from "@/lib/command-menu-event";
import { scrolling } from "@/lib/recipes";
import { cn } from "@/lib/utils";

type LayerKind = "frame" | "layout" | "button" | "input" | "text" | "svg" | "media";

type LayerInfo = {
  kind: LayerKind;
  label: string;
  detail?: string;
};

type LayerNode = {
  id: string;
  element: Element;
  label: string;
  detail?: string;
  kind: LayerKind;
  children: Array<LayerNode>;
};

const SKIP_TAGS = new Set(["script", "style", "noscript", "template", "defs"]);
const TEXT_TAGS = new Set([
  "p",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "span",
  "label",
  "code",
  "pre",
  "time",
  "strong",
  "em",
  "small",
  "dt",
  "dd",
]);

function directText(el: Element): string {
  let out = "";
  for (const node of el.childNodes) {
    if (node.nodeType === 3 && node.textContent) {
      out += node.textContent;
    }
  }
  return out.replaceAll(/\s+/g, " ").trim();
}

function classifyElement(el: Element): LayerInfo {
  const tag = el.tagName.toLowerCase();
  const role = el.getAttribute("role");
  const ariaLabel = el.getAttribute("aria-label")?.trim();
  const text =
    directText(el) || (el.children.length === 0 ? (el.textContent?.trim() ?? "") : "");
  const shortText = text
    ? text.length > 22
      ? `${text.slice(0, 21)}…`
      : text
    : undefined;

  if (tag === "svg") {
    return { kind: "svg", label: ariaLabel || "Icon" };
  }
  if (tag === "img" || tag === "video" || tag === "canvas") {
    return { kind: "media", label: ariaLabel || tag.toUpperCase() };
  }
  if (
    tag === "button" ||
    tag === "a" ||
    role === "button" ||
    role === "tab" ||
    role === "menuitem"
  ) {
    const base = role === "tab" ? "Tab" : tag === "a" ? "Link" : "Button";
    return { kind: "button", label: base, detail: ariaLabel || shortText };
  }
  if (
    tag === "input" ||
    tag === "textarea" ||
    tag === "select" ||
    role === "slider" ||
    role === "switch" ||
    role === "checkbox" ||
    role === "combobox"
  ) {
    const base =
      role === "slider"
        ? "Slider"
        : role === "switch"
          ? "Switch"
          : role === "checkbox"
            ? "Checkbox"
            : tag === "textarea"
              ? "TextArea"
              : "Input";
    return {
      kind: "input",
      label: base,
      detail: ariaLabel || el.getAttribute("placeholder") || undefined,
    };
  }
  if (TEXT_TAGS.has(tag)) {
    const base = tag.startsWith("h")
      ? tag.toUpperCase()
      : tag === "code" || tag === "pre"
        ? "Code"
        : "Text";
    return { kind: "text", label: base, detail: shortText };
  }

  const cls = typeof el.className === "string" ? el.className : "";
  if (cls.includes("bg-surface-inset")) {
    return { kind: "frame", label: "Panel", detail: ariaLabel };
  }
  if (cls.includes("bg-surface")) {
    return { kind: "frame", label: "Shell", detail: ariaLabel };
  }
  if (cls.includes("bg-tint")) {
    return { kind: "frame", label: "Inset", detail: ariaLabel };
  }
  if (
    tag === "header" ||
    tag === "footer" ||
    tag === "nav" ||
    tag === "section" ||
    tag === "article"
  ) {
    return {
      kind: "frame",
      label: tag[0].toUpperCase() + tag.slice(1),
      detail: ariaLabel,
    };
  }
  if (role) {
    return {
      kind: "layout",
      label: role[0].toUpperCase() + role.slice(1),
      detail: ariaLabel || shortText,
    };
  }
  if (cls.includes("grid")) {
    return { kind: "layout", label: "Grid", detail: ariaLabel };
  }
  if (cls.includes("flex")) {
    return { kind: "layout", label: "Stack", detail: ariaLabel || shortText };
  }
  return {
    kind: "frame",
    label: tag === "div" ? "Frame" : tag,
    detail: ariaLabel || shortText,
  };
}

function isMeaningful(el: Element): boolean {
  const tag = el.tagName.toLowerCase();
  if (SKIP_TAGS.has(tag)) {
    return false;
  }
  if (el.hasAttribute("hidden") || el.classList.contains("sr-only")) {
    return false;
  }
  if (
    tag === "svg" &&
    el.getAttribute("aria-hidden") === "true" &&
    el.closest("button, a")
  ) {
    // Decorative icon inside a button is noise unless inspecting the button directly.
    return false;
  }
  return true;
}

const SURFACE_CLASS_RE = /(?:^|\s)(?:bg-|border(?:-|\s|$)|shadow|ring-)/;

function hasVisualSurface(el: Element): boolean {
  const cls = typeof el.className === "string" ? el.className : "";
  return SURFACE_CLASS_RE.test(cls);
}

function buildLayerTree(root: Element, maxDepth = 6): Array<LayerNode> {
  const walk = (parent: Element, path: string, depth: number): Array<LayerNode> => {
    if (depth > maxDepth) {
      return [];
    }
    const nodes: Array<LayerNode> = [];
    const children = Array.from(parent.children);
    for (let i = 0; i < children.length; i++) {
      const el = children[i];
      if (!isMeaningful(el)) {
        continue;
      }
      const tag = el.tagName.toLowerCase();
      const childPath = `${path}.${i}`;
      const childNodes = tag === "svg" ? [] : walk(el, childPath, depth + 1);

      // Flatten transparent single-child wrapper divs with no direct text or role.
      const isPlainDiv =
        tag === "div" &&
        !el.getAttribute("role") &&
        !el.getAttribute("aria-label") &&
        !directText(el) &&
        !hasVisualSurface(el);
      if (isPlainDiv && childNodes.length === 1) {
        nodes.push(childNodes[0]);
        continue;
      }
      if (isPlainDiv && childNodes.length === 0) {
        continue;
      }

      const info = classifyElement(el);
      nodes.push({
        id: childPath,
        element: el,
        label: info.label,
        detail: info.detail,
        kind: info.kind,
        children: childNodes,
      });
    }
    return nodes;
  };
  return walk(root, "0", 0);
}

function LayerGlyph({ kind, selected }: { kind: LayerKind; selected: boolean }) {
  const weight = selected ? "fill" : "bold";
  const className = cn(
    "size-3 shrink-0",
    selected ? "text-brand" : "text-muted-foreground/80",
  );
  switch (kind) {
    case "frame":
      return <FrameCorners weight={weight} className={className} aria-hidden="true" />;
    case "layout":
      return <SquaresFour weight={weight} className={className} aria-hidden="true" />;
    case "button":
      return <CursorClick weight={weight} className={className} aria-hidden="true" />;
    case "input":
      return <Textbox weight={weight} className={className} aria-hidden="true" />;
    case "text":
      return <TextT weight={weight} className={className} aria-hidden="true" />;
    case "svg":
      return <Shapes weight={weight} className={className} aria-hidden="true" />;
    case "media":
      return <ImageIcon weight={weight} className={className} aria-hidden="true" />;
  }
}

export type CanvasLayersPanelProps = {
  name: string;
  stageRef: RefObject<HTMLDivElement | null>;
  /** Changes whenever the rendered demo remounts or mutates meaningfully. */
  treeVersion: string;
  selectedElement: Element | null;
  overriddenElements: ReadonlySet<Element>;
  hiddenElements: ReadonlySet<Element>;
  onSelectLayer: (el: Element | null) => void;
  onToggleHidden: (el: Element) => void;
  onHoverLayer: (el: Element | null) => void;
  previousComponent?: { name: string; onSelect: () => void };
  nextComponent?: { name: string; onSelect: () => void };
  onSwitchComponent?: () => void;
};

/**
 * Left workbench sidebar adapted from OpenPencil's LayersPanel: component
 * switcher, variant list, and a live DOM layer tree synced with the canvas
 * inspect overlay and right inspector.
 */
export const CanvasLayersPanel = memo(function CanvasLayersPanel({
  name,
  stageRef,
  treeVersion,
  selectedElement,
  overriddenElements,
  hiddenElements,
  onSelectLayer,
  onToggleHidden,
  onHoverLayer,
  previousComponent,
  nextComponent,
  onSwitchComponent,
}: CanvasLayersPanelProps) {
  const [layers, setLayers] = useState<Array<LayerNode>>([]);
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const timerRef = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    const root = stageRef.current;
    if (!root) {
      return;
    }
    const scan = () => {
      if (!root.isConnected) {
        return;
      }
      setLayers(buildLayerTree(root));
    };
    const schedule = () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
      timerRef.current = setTimeout(scan, 260);
    };

    const raf = requestAnimationFrame(scan);
    // Rescan after Suspense / entrance settle.
    const settle = setTimeout(scan, 500);
    const observer = new MutationObserver(schedule);
    observer.observe(root, {
      childList: true,
      subtree: true,
    });
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(settle);
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
      observer.disconnect();
    };
  }, [stageRef, treeVersion]);

  const toggleNode = (id: string) =>
    setCollapsed((prev) => ({ ...prev, [id]: !prev[id] }));

  return (
    <aside
      aria-label="Component layers"
      data-testid="canvas-layers-panel"
      className="flex min-h-0 flex-1 flex-col overflow-hidden"
    >
      {/* Component switcher header */}
      <div className="flex shrink-0 items-center gap-1 px-2.5 pt-2.5 pb-2">
        <Tooltip content="Switch component (⌘K)">
          <Button
            variant="quiet"
            onClick={onSwitchComponent ?? openCommandMenu}
            aria-haspopup="dialog"
            aria-label="Switch component"
            className="h-8 min-w-0 flex-1 justify-start gap-1.5 rounded-xl px-2 text-[0.8125rem] font-medium text-foreground"
          >
            <span className="min-w-0 flex-1 truncate text-start">{name}</span>
            <CaretUpDown
              weight="bold"
              className="size-3.5 shrink-0 text-muted-foreground"
              aria-hidden="true"
            />
          </Button>
        </Tooltip>
        {previousComponent && (
          <IconButton
            icon={CaretLeft}
            iconWeight="bold"
            label={`Previous component: ${previousComponent.name}`}
            tooltip={`Previous: ${previousComponent.name}`}
            onClick={previousComponent.onSelect}
            className="h-7 w-7 shrink-0"
          />
        )}
        {nextComponent && (
          <IconButton
            icon={CaretRight}
            iconWeight="bold"
            label={`Next component: ${nextComponent.name}`}
            tooltip={`Next: ${nextComponent.name}`}
            onClick={nextComponent.onSelect}
            className="h-7 w-7 shrink-0"
          />
        )}
      </div>

      {/* Live DOM Layer Tree */}
      <div className="flex min-h-0 flex-1 flex-col px-2 pt-1 pb-2">
        <div className="flex shrink-0 items-center justify-between px-2 pb-1">
          <span className="flex items-center gap-1.5 text-[0.6875rem] font-medium text-muted-foreground">
            <Stack weight="bold" className="size-3" aria-hidden="true" />
            Layers
          </span>
          {selectedElement ? (
            <button
              type="button"
              onClick={() => onSelectLayer(null)}
              className="rounded-full px-1.5 py-0.5 text-[0.6875rem] text-muted-foreground transition-colors hover:bg-tint hover:text-foreground"
            >
              Clear
            </button>
          ) : (
            <span className="text-[0.625rem] text-muted-foreground/70">
              Click to style
            </span>
          )}
        </div>
        <div
          className={cn(scrolling.y, "flex min-h-0 flex-1 flex-col gap-0.5 pe-0.5")}
          onPointerLeave={() => onHoverLayer(null)}
        >
          {layers.length === 0 ? (
            <p className="px-2 py-2 text-xs text-muted-foreground">Loading layers…</p>
          ) : (
            layers.map((node) => (
              <LayerRow
                key={node.id}
                node={node}
                depth={0}
                collapsed={collapsed}
                onToggle={toggleNode}
                selectedElement={selectedElement}
                overriddenElements={overriddenElements}
                hiddenElements={hiddenElements}
                onSelectLayer={onSelectLayer}
                onToggleHidden={onToggleHidden}
                onHoverLayer={onHoverLayer}
              />
            ))
          )}
        </div>
      </div>
    </aside>
  );
});

function LayerRow({
  node,
  depth,
  collapsed,
  onToggle,
  selectedElement,
  overriddenElements,
  hiddenElements,
  onSelectLayer,
  onToggleHidden,
  onHoverLayer,
}: {
  node: LayerNode;
  depth: number;
  collapsed: Record<string, boolean>;
  onToggle: (id: string) => void;
  selectedElement: Element | null;
  overriddenElements: ReadonlySet<Element>;
  hiddenElements: ReadonlySet<Element>;
  onSelectLayer: (el: Element | null) => void;
  onToggleHidden: (el: Element) => void;
  onHoverLayer: (el: Element | null) => void;
}) {
  const isSelected = selectedElement === node.element;
  const isModified = overriddenElements.has(node.element);
  const isHidden = hiddenElements.has(node.element);
  const hasChildren = node.children.length > 0;
  const isClosed = collapsed[node.id] === true;

  return (
    <>
      <div
        className={cn(
          "group flex h-7 items-center gap-0.5 rounded-lg pe-1.5 text-xs transition-colors",
          isSelected
            ? "bg-brand/14 text-foreground"
            : "text-muted-foreground hover:bg-tint-faint hover:text-foreground",
          isHidden && "opacity-50",
        )}
        style={{ paddingInlineStart: `${depth * 12 + 4}px` }}
        onPointerEnter={() => onHoverLayer(node.element)}
      >
        {hasChildren ? (
          <button
            type="button"
            aria-label={isClosed ? `Expand ${node.label}` : `Collapse ${node.label}`}
            onClick={(event) => {
              event.stopPropagation();
              onToggle(node.id);
            }}
            className="flex size-4 shrink-0 items-center justify-center rounded text-muted-foreground/70 hover:text-foreground"
          >
            {isClosed ? (
              <CaretRight weight="bold" className="size-2.5" aria-hidden="true" />
            ) : (
              <CaretDown weight="bold" className="size-2.5" aria-hidden="true" />
            )}
          </button>
        ) : (
          <span aria-hidden="true" className="size-4 shrink-0" />
        )}
        <button
          type="button"
          onClick={() => onSelectLayer(isSelected ? null : node.element)}
          className="flex min-w-0 flex-1 items-center gap-1.5 text-start focus-visible:outline-none"
        >
          <LayerGlyph kind={node.kind} selected={isSelected} />
          <span className={cn("truncate", isSelected && "font-medium")}>
            {node.label}
          </span>
          {node.detail && (
            <span className="min-w-0 truncate text-[0.6875rem] text-muted-foreground/75">
              {node.detail}
            </span>
          )}
        </button>
        {isModified && !isHidden && (
          <span
            aria-label="Modified layer"
            className="size-1.5 shrink-0 rounded-full bg-brand"
          />
        )}
        <button
          type="button"
          aria-label={isHidden ? `Show ${node.label}` : `Hide ${node.label}`}
          title={isHidden ? "Show layer" : "Hide layer"}
          onClick={(event) => {
            event.stopPropagation();
            onToggleHidden(node.element);
          }}
          className={cn(
            "flex size-5 shrink-0 items-center justify-center rounded text-muted-foreground/75 transition-opacity hover:bg-tint hover:text-foreground",
            isHidden
              ? "opacity-100"
              : "opacity-0 group-hover:opacity-100 focus-visible:opacity-100",
          )}
        >
          {isHidden ? (
            <EyeSlash weight="bold" className="size-3" aria-hidden="true" />
          ) : (
            <Eye weight="bold" className="size-3" aria-hidden="true" />
          )}
        </button>
      </div>
      {hasChildren &&
        !isClosed &&
        node.children.map((child) => (
          <LayerRow
            key={child.id}
            node={child}
            depth={depth + 1}
            collapsed={collapsed}
            onToggle={onToggle}
            selectedElement={selectedElement}
            overriddenElements={overriddenElements}
            hiddenElements={hiddenElements}
            onSelectLayer={onSelectLayer}
            onToggleHidden={onToggleHidden}
            onHoverLayer={onHoverLayer}
          />
        ))}
    </>
  );
}
