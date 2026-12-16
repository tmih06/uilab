"use client";

import {
  ArrowCounterClockwise,
  CaretDown,
  Checkerboard,
  CornersOut,
  Crosshair,
  Cursor,
  DotsNine,
  FrameCorners,
  GridFour,
  HandPalm,
  MagnifyingGlassMinus,
  MagnifyingGlassPlus,
  Ruler,
  SidebarSimple,
  SlidersHorizontal,
  Square,
} from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import { memo } from "react";
import type { RefObject } from "react";
import { Menu } from "@/components/ui/action-menu";
import type { MenuGroup } from "@/components/ui/action-menu";
import { Tooltip } from "@/components/ui/tooltip-hint";
import { cn } from "@/lib/utils";
import {
  CANVAS_SURFACES,
  FRAME_PRESETS,
  ZOOM_PRESETS,
  isCanvasSurface,
  isFramePresetId,
} from "./canvas-types";
import type { CanvasSurface, CanvasTool, FramePresetId } from "./canvas-types";

export type CanvasToolbarProps = {
  tool: CanvasTool;
  onToolChange: (tool: CanvasTool) => void;
  zoom: number;
  zoomLabelRef?: RefObject<HTMLSpanElement | null>;
  onZoomChange: (zoom: number) => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onZoomFit: () => void;
  framePreset: FramePresetId;
  onFramePresetChange: (preset: FramePresetId) => void;
  surface: CanvasSurface;
  onSurfaceChange: (surface: CanvasSurface) => void;
  showRulers: boolean;
  onToggleRulers: () => void;
  showOutlines: boolean;
  onToggleOutlines: () => void;
  showFrameLabel: boolean;
  onToggleFrameLabel: () => void;
  onReplay: () => void;
  leftOpen: boolean;
  onToggleLeft: () => void;
  rightOpen: boolean;
  onToggleRight: () => void;
  /** True while Space is temporarily held for panning. */
  spacePanning?: boolean;
};

const dockButton =
  "flex size-8 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-[background-color,color,scale] duration-150 ease-ui-out hover:bg-tint hover:text-foreground active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring";

const dockButtonActive =
  "bg-foreground text-background hover:bg-foreground/90 hover:text-background";

function ToolBtn({
  icon: IconComp,
  label,
  shortcut,
  active,
  onClick,
}: {
  icon: Icon;
  label: string;
  shortcut?: string;
  active?: boolean;
  onClick: () => void;
}) {
  return (
    <Tooltip content={shortcut ? `${label} (${shortcut})` : label}>
      <button
        type="button"
        aria-label={label}
        aria-pressed={active}
        onClick={onClick}
        className={cn(dockButton, active && dockButtonActive)}
      >
        <IconComp
          weight={active ? "fill" : "bold"}
          className="size-4"
          aria-hidden="true"
        />
      </button>
    </Tooltip>
  );
}

function SurfaceGlyph({ surface }: { surface: CanvasSurface }) {
  switch (surface) {
    case "dots":
      return <DotsNine weight="bold" className="size-4" aria-hidden="true" />;
    case "grid":
      return <GridFour weight="bold" className="size-4" aria-hidden="true" />;
    case "checker":
      return <Checkerboard weight="bold" className="size-4" aria-hidden="true" />;
    case "blank":
      return <Square weight="bold" className="size-4" aria-hidden="true" />;
  }
}

function surfaceIcon(surface: CanvasSurface): Icon {
  switch (surface) {
    case "dots":
      return DotsNine;
    case "grid":
      return GridFour;
    case "checker":
      return Checkerboard;
    case "blank":
      return Square;
  }
}

/**
 * Floating bottom toolkit dock adapted from OpenPencil's DesktopToolbar and
 * ZoomDropdown. Sits centered over the canvas with quick tools, viewport frame
 * presets, surface options, zoom menu, and sidebar toggles.
 */
export const CanvasToolbar = memo(function CanvasToolbar({
  tool,
  onToolChange,
  zoom,
  zoomLabelRef,
  onZoomChange,
  onZoomIn,
  onZoomOut,
  onZoomFit,
  framePreset,
  onFramePresetChange,
  surface,
  onSurfaceChange,
  showRulers,
  onToggleRulers,
  showOutlines,
  onToggleOutlines,
  showFrameLabel,
  onToggleFrameLabel,
  onReplay,
  leftOpen,
  onToggleLeft,
  rightOpen,
  onToggleRight,
  spacePanning = false,
}: CanvasToolbarProps) {
  const effectiveTool: CanvasTool = spacePanning ? "hand" : tool;
  const zoomPct = Math.round(zoom * 100);

  const frameGroups: Array<MenuGroup> = [
    {
      label: "Frame viewport",
      items: [
        {
          type: "radio",
          id: "frame-preset",
          value: framePreset,
          onValueChange: (next) => {
            if (isFramePresetId(next)) {
              onFramePresetChange(next);
            }
          },
          options: FRAME_PRESETS.map((preset) => ({
            value: preset.id,
            label: preset.label,
          })),
        },
      ],
    },
  ];

  const viewGroups: Array<MenuGroup> = [
    {
      label: "Canvas surface",
      items: [
        {
          type: "radio",
          id: "canvas-surface",
          value: surface,
          onValueChange: (next) => {
            if (isCanvasSurface(next)) {
              onSurfaceChange(next);
            }
          },
          options: CANVAS_SURFACES.map((item) => ({
            value: item.id,
            label: item.label,
            icon: surfaceIcon(item.id),
          })),
        },
      ],
    },
    {
      label: "Guides",
      items: [
        {
          type: "checkbox",
          id: "rulers",
          label: "Rulers",
          icon: Ruler,
          checked: showRulers,
          onCheckedChange: () => onToggleRulers(),
        },
        {
          type: "checkbox",
          id: "outlines",
          label: "Element outlines",
          icon: FrameCorners,
          checked: showOutlines,
          onCheckedChange: () => onToggleOutlines(),
        },
        {
          type: "checkbox",
          id: "frame-label",
          label: "Artboard header",
          checked: showFrameLabel,
          onCheckedChange: () => onToggleFrameLabel(),
        },
      ],
    },
  ];

  const zoomGroups: Array<MenuGroup> = [
    {
      items: [
        {
          id: "zoom-in",
          label: "Zoom in",
          icon: MagnifyingGlassPlus,
          shortcut: "+",
          onSelect: onZoomIn,
        },
        {
          id: "zoom-out",
          label: "Zoom out",
          icon: MagnifyingGlassMinus,
          shortcut: "−",
          onSelect: onZoomOut,
        },
        {
          id: "zoom-fit",
          label: "Zoom to fit",
          icon: CornersOut,
          shortcut: "⇧1",
          onSelect: onZoomFit,
        },
      ],
    },
    {
      label: "Scale",
      items: [
        {
          type: "radio",
          id: "zoom-presets",
          value: String(zoom),
          onValueChange: (val) => onZoomChange(Number(val)),
          options: ZOOM_PRESETS.map((level) => ({
            value: String(level),
            label: `${Math.round(level * 100)}%`,
          })),
        },
      ],
    },
  ];

  return (
    <div
      data-testid="canvas-toolbar"
      role="toolbar"
      aria-label="Canvas tools"
      className="pointer-events-auto absolute bottom-3.5 left-1/2 z-30 flex max-w-[calc(100%-1.5rem)] -translate-x-1/2 items-center gap-0.5 rounded-full bg-surface-raised p-1 shadow-[0_8px_24px_rgba(0,0,0,0.16),0_1px_2px_rgba(0,0,0,0.1)] select-none"
    >
      {/* Primary pointer modes */}
      <ToolBtn
        icon={Cursor}
        label="Interact"
        shortcut="I"
        active={effectiveTool === "interact"}
        onClick={() => onToolChange("interact")}
      />
      <ToolBtn
        icon={Crosshair}
        label="Inspect & resize"
        shortcut="V"
        active={effectiveTool === "select"}
        onClick={() => onToolChange("select")}
      />
      <ToolBtn
        icon={HandPalm}
        label="Hand pan"
        shortcut="H / Space"
        active={effectiveTool === "hand"}
        onClick={() => onToolChange("hand")}
      />

      <span aria-hidden="true" className="mx-1 h-4 w-px shrink-0 bg-tint-strong" />

      {/* Frame presets */}
      <Menu
        side="top"
        align="center"
        groups={frameGroups}
        trigger={
          <button
            type="button"
            aria-label="Frame viewport size"
            title="Frame viewport presets (F)"
            className={cn(dockButton, framePreset !== "auto" && "text-brand")}
          >
            <FrameCorners weight="bold" className="size-4" aria-hidden="true" />
          </button>
        }
      />

      {/* Surface & Guides */}
      <Menu
        side="top"
        align="center"
        groups={viewGroups}
        trigger={
          <button
            type="button"
            aria-label="Canvas surface and guides"
            title="Canvas surface and guides"
            className={cn(dockButton, (showRulers || showOutlines) && "text-brand")}
          >
            <SurfaceGlyph surface={surface} />
          </button>
        }
      />

      {/* Replay entrance */}
      <ToolBtn
        icon={ArrowCounterClockwise}
        label="Replay animation"
        shortcut="P"
        onClick={onReplay}
      />

      <span aria-hidden="true" className="mx-1 h-4 w-px shrink-0 bg-tint-strong" />

      {/* Zoom dropdown */}
      <Menu
        side="top"
        align="center"
        groups={zoomGroups}
        trigger={
          <button
            type="button"
            aria-label={`Canvas zoom ${zoomPct}%`}
            className="flex h-8 shrink-0 items-center gap-1 rounded-full px-2.5 font-mono text-xs text-foreground tabular-nums transition-colors hover:bg-tint focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring"
          >
            <span ref={zoomLabelRef}>{zoomPct}%</span>
            <CaretDown
              weight="bold"
              className="size-2.5 text-muted-foreground"
              aria-hidden="true"
            />
          </button>
        }
      />

      {/* Panel toggles (desktop) */}
      <span
        aria-hidden="true"
        className="mx-1 hidden h-4 w-px shrink-0 bg-tint-strong lg:block"
      />
      <div className="hidden items-center gap-0.5 lg:flex">
        <ToolBtn
          icon={SidebarSimple}
          label={leftOpen ? "Hide layers panel" : "Show layers panel"}
          shortcut="["
          active={leftOpen}
          onClick={onToggleLeft}
        />
        <ToolBtn
          icon={SlidersHorizontal}
          label={rightOpen ? "Hide inspector" : "Show inspector"}
          shortcut="]"
          active={rightOpen}
          onClick={onToggleRight}
        />
      </div>
    </div>
  );
});
