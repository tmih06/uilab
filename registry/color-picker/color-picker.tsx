// uilab (https://uilab.tmih06.com) · MIT License
// Copyright (c) 2026 TUFFUI contributors
// Copyright (c) 2026 tmih06
"use client";

import { useLabels } from "@/components/ui/i18n";
import {
  Slider as UiSlider,
  SliderControl,
  SliderThumb,
  SliderTrack,
} from "@ui-sdk/react/slider";
import { useState } from "react";
import { Button, Pressable } from "@/components/ui/action-button";
import type { ButtonVariant } from "@/components/ui/action-button";
import { fieldClasses } from "@/components/ui/field";
import { Popover } from "@/components/ui/popover-panel";
import { CSS_EASE_OUT } from "@/lib/motion-tokens";
import { cn } from "@/lib/utils";

export type ColorPickerLabels = {
  /** Panel title and the trigger's accessible name. */
  color: string;
  /** Hex input name. */
  hex: string;
  /** Hue slider name. */
  hue: string;
  /** Saturation slider name. */
  saturation: string;
  /** Lightness slider name. */
  lightness: string;
  /** Heading above the preset swatches. */
  presets: string;
  /** Names a preset swatch. */
  chooseColor: (color: string) => string;
};

const defaultLabels: ColorPickerLabels = {
  color: "Color",
  hex: "Hex color",
  hue: "Hue",
  saturation: "Saturation",
  lightness: "Lightness",
  presets: "Presets",
  chooseColor: (color) => `Use ${color}`,
};

const DEFAULT_PRESETS = [
  "#1f63e6",
  "#7c3aed",
  "#0f9f6e",
  "#f59e0b",
  "#e11d48",
  "#171717",
  "#737373",
  "#f8fafc",
];

type Hsl = { h: number; s: number; l: number };

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

/** Accepts `#rgb`, `rgb`, `#rrggbb` or `rrggbb`, and returns lowercase `#rrggbb`. */
function normalizeHex(input: string): string | null {
  const match = input.trim().match(/^#?([\da-f]{3}|[\da-f]{6})$/i);
  if (!match) {
    return null;
  }
  const raw = match[1].toLowerCase();
  const expanded =
    raw.length === 3
      ? raw
          .split("")
          .map((channel) => channel + channel)
          .join("")
      : raw;
  return `#${expanded}`;
}

function hexToRgb(hex: string): [number, number, number] {
  const value = Number.parseInt(hex.slice(1), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

function rgbToHex([r, g, b]: [number, number, number]): string {
  return `#${[r, g, b]
    .map((channel) => clamp(Math.round(channel), 0, 255).toString(16).padStart(2, "0"))
    .join("")}`;
}

function rgbToHsl([r255, g255, b255]: [number, number, number]): Hsl {
  const r = r255 / 255;
  const g = g255 / 255;
  const b = b255 / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) {
    return { h: 0, s: 0, l: l * 100 };
  }
  const delta = max - min;
  const s = l > 0.5 ? delta / (2 - max - min) : delta / (max + min);
  let h: number;
  if (max === r) {
    h = (g - b) / delta + (g < b ? 6 : 0);
  } else if (max === g) {
    h = (b - r) / delta + 2;
  } else {
    h = (r - g) / delta + 4;
  }
  return { h: h * 60, s: s * 100, l: l * 100 };
}

function hslToHex({ h, s, l }: Hsl): string {
  const hue = (((h % 360) + 360) % 360) / 60;
  const saturation = clamp(s, 0, 100) / 100;
  const lightness = clamp(l, 0, 100) / 100;
  const chroma = (1 - Math.abs(2 * lightness - 1)) * saturation;
  const x = chroma * (1 - Math.abs((hue % 2) - 1));
  const m = lightness - chroma / 2;
  let r = 0;
  let g = 0;
  let b = 0;
  switch (Math.floor(hue)) {
    case 0:
      r = chroma;
      g = x;
      break;
    case 1:
      r = x;
      g = chroma;
      break;
    case 2:
      g = chroma;
      b = x;
      break;
    case 3:
      g = x;
      b = chroma;
      break;
    case 4:
      r = x;
      b = chroma;
      break;
    default:
      r = chroma;
      b = x;
      break;
  }
  return rgbToHex([(r + m) * 255, (g + m) * 255, (b + m) * 255]);
}

const hslCss = (h: number, s: number, l: number) =>
  `hsl(${Math.round(h)} ${Math.round(s)}% ${Math.round(l)}%)`;

function ChannelSlider({
  label,
  shortLabel,
  value,
  max,
  gradient,
  suffix,
  onValueChange,
}: {
  label: string;
  shortLabel: string;
  value: number;
  max: number;
  gradient: string;
  suffix: string;
  onValueChange: (value: number) => void;
}) {
  return (
    <div className="grid grid-cols-[0.875rem_minmax(0,1fr)_2rem] items-center gap-2">
      <span className="ps-1 text-xs font-medium text-muted-foreground">{shortLabel}</span>
      <UiSlider
        dir="ltr"
        value={value}
        onValueChange={(next) => {
          const channel = (Array.isArray(next) ? next[0] : next) as unknown;
          if (typeof channel === "number") {
            onValueChange(channel);
          }
        }}
        min={0}
        max={max}
        step={1}
        className="group/color-slider relative flex h-7 min-w-0 touch-none items-center select-none"
      >
        <SliderControl className="relative flex h-full w-full items-center">
          <SliderTrack
            className="relative h-2.5 w-full overflow-visible rounded-full"
            style={{ background: gradient }}
          >
            <SliderThumb
              aria-label={label}
              className="size-4 rounded-full bg-[linear-gradient(180deg,#ffffff,#e2e2e2)] shadow-[0_1px_2px_rgb(0_0_0/0.25)] transition-[scale] duration-150 outline-none has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring data-dragging:scale-110 dark:bg-[linear-gradient(180deg,#a8a8a8,#7a7a7a)]"
              style={{ transitionTimingFunction: CSS_EASE_OUT }}
            />
          </SliderTrack>
        </SliderControl>
      </UiSlider>
      <span className="text-end font-mono text-xs text-muted-foreground tabular-nums">
        {Math.round(value)}
        {suffix}
      </span>
    </div>
  );
}

export type ColorPickerProps = {
  /** Current `#rrggbb` color. Omit for an uncontrolled picker. */
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  /** Quick swatches below the HSL controls. Pass an empty array to hide them. */
  presets?: Array<string>;
  /** Shows only the swatch in the trigger, for compact toolbars. */
  swatchOnly?: boolean;
  /** Visible trigger text; defaults to the current hex value. */
  triggerLabel?: React.ReactNode;
  /** Button treatment for the trigger. */
  triggerVariant?: ButtonVariant;
  disabled?: boolean;
  side?: "top" | "right" | "bottom" | "left";
  align?: "start" | "center" | "end";
  /** Your own UI strings, for translating. */
  labels?: Partial<ColorPickerLabels>;
  /** Classes for the trigger button. */
  className?: string;
  /** Classes for the floating panel. */
  panelClassName?: string;
};

/**
 * A color field whose popup edits hue, saturation, lightness, hex, or a preset.
 * Sliders and the hex field are keyboard-operable; the panel keeps the same
 * popup, field and control styling as the rest of the library.
 */
export function ColorPicker({
  value,
  defaultValue = "#1f63e6",
  onValueChange,
  presets = DEFAULT_PRESETS,
  swatchOnly = false,
  triggerLabel,
  triggerVariant = "raised",
  disabled,
  side = "bottom",
  align = "center",
  labels: labelOverrides,
  className,
  panelClassName,
}: ColorPickerProps) {
  const labels = useLabels("color-picker", defaultLabels, labelOverrides);
  const [inner, setInner] = useState(() => normalizeHex(defaultValue) ?? "#1f63e6");
  const controlledColor = value === undefined ? null : normalizeHex(value);
  const color = controlledColor ?? inner;
  const [draft, setDraft] = useState(color);
  const [draftColor, setDraftColor] = useState(color);
  if (draftColor !== color) {
    setDraftColor(color);
    setDraft(color);
  }
  const hsl = rgbToHsl(hexToRgb(color));

  const setColor = (input: string) => {
    const next = normalizeHex(input);
    if (!next) {
      return false;
    }
    if (value === undefined) {
      setInner(next);
    }
    onValueChange?.(next);
    return true;
  };
  const commitDraft = () => {
    if (!setColor(draft)) {
      setDraft(color);
    }
  };
  const setChannel = (channel: keyof Hsl, next: number) => {
    setColor(hslToHex({ ...hsl, [channel]: next }));
  };

  const hueGradient = `linear-gradient(to right, ${[0, 60, 120, 180, 240, 300, 360]
    .map((stop) => `hsl(${stop} 100% 50%)`)
    .join(", ")})`;
  const saturationGradient = `linear-gradient(to right, ${hslCss(hsl.h, 0, hsl.l)}, ${hslCss(
    hsl.h,
    100,
    hsl.l,
  )})`;
  const lightnessGradient = `linear-gradient(to right, #000000, ${hslCss(
    hsl.h,
    hsl.s,
    50,
  )}, #ffffff)`;

  return (
    <Popover
      title={labels.color}
      side={side}
      align={align}
      className={cn("w-64", panelClassName)}
      trigger={
        <Button
          variant={triggerVariant}
          size="sm"
          disabled={disabled}
          aria-label={`${labels.color}: ${color}`}
          className={cn(swatchOnly && "w-8 px-0", className)}
        >
          <span
            aria-hidden="true"
            className="size-3.5 shrink-0 rounded-full shadow-[inset_0_0_0_1px_rgb(0_0_0/0.16)]"
            style={{ backgroundColor: color }}
          />
          {!swatchOnly && (
            <span
              className={cn(
                "min-w-0 truncate text-xs",
                triggerLabel === undefined && "font-mono uppercase",
              )}
            >
              {triggerLabel ?? color}
            </span>
          )}
        </Button>
      }
    >
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className="size-8 shrink-0 rounded-full shadow-[inset_0_0_0_1px_rgb(0_0_0/0.16)]"
            style={{ backgroundColor: color }}
          />
          <input
            dir="ltr"
            aria-label={labels.hex}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onBlur={commitDraft}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                commitDraft();
              }
            }}
            spellCheck={false}
            className={cn(
              fieldClasses({ size: "sm" }),
              "min-w-0 flex-1 px-3 font-mono text-xs uppercase",
            )}
          />
        </div>

        <div className="flex flex-col gap-0.5">
          <ChannelSlider
            label={labels.hue}
            shortLabel="H"
            value={hsl.h}
            max={359}
            gradient={hueGradient}
            suffix="°"
            onValueChange={(next) => setChannel("h", next)}
          />
          <ChannelSlider
            label={labels.saturation}
            shortLabel="S"
            value={hsl.s}
            max={100}
            gradient={saturationGradient}
            suffix="%"
            onValueChange={(next) => setChannel("s", next)}
          />
          <ChannelSlider
            label={labels.lightness}
            shortLabel="L"
            value={hsl.l}
            max={100}
            gradient={lightnessGradient}
            suffix="%"
            onValueChange={(next) => setChannel("l", next)}
          />
        </div>

        {presets.length > 0 && (
          <div>
            <div className="mb-1.5 px-1 text-xs font-medium text-muted-foreground">
              {labels.presets}
            </div>
            <div className="grid grid-cols-8 gap-1.5">
              {presets.map((preset) => {
                const presetColor = normalizeHex(preset);
                if (!presetColor) {
                  return null;
                }
                const selected = presetColor === color;
                return (
                  <Pressable
                    key={preset}
                    aria-label={labels.chooseColor(presetColor)}
                    onClick={() => setColor(presetColor)}
                    className="flex h-7 items-center justify-center rounded-lg bg-tint-faint p-1 hover:bg-tint focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring"
                  >
                    <span
                      aria-hidden="true"
                      className={cn(
                        "size-full rounded-md shadow-[inset_0_0_0_1px_rgb(0_0_0/0.16)]",
                        selected && "outline-2 outline-offset-2 outline-ring",
                      )}
                      style={{ backgroundColor: presetColor }}
                    />
                  </Pressable>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </Popover>
  );
}
