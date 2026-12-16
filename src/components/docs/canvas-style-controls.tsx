"use client";

import {
  CaretDown,
  Globe,
  Monitor,
  Moon,
  Palette,
  Sun,
  TextAa,
} from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import { memo, useState } from "react";
import { Menu } from "@/components/ui/action-menu";
import { Switch } from "@/components/ui/choice-controls";
import { Tooltip } from "@/components/ui/tooltip-hint";
import {
  RADIUS_MAX,
  RADIUS_MIN,
  STYLE_FONTS,
  brandForColor,
  brandHexForStyle,
} from "@/lib/playground-style";
import type { PlaygroundStyle } from "@/lib/playground-style";
import { cn } from "@/lib/utils";
import { languageChoices } from "./preview-language";
import type { PreviewThemeMode } from "./preview-tools";

type CanvasStyleControlsProps = {
  themeMode: PreviewThemeMode;
  onThemeModeChange: (mode: PreviewThemeMode) => void;
  style: PlaygroundStyle;
  onStylePatch: (patch: Partial<PlaygroundStyle>) => void;
  languageCode: string;
  onLanguageChange: (next: string, keyboard: boolean) => void;
  reduced: boolean;
  onMotionChange: (reduced: boolean) => void;
};

const themeMeta: Record<PreviewThemeMode, { label: string; icon: Icon }> = {
  system: { label: "System theme", icon: Monitor },
  light: { label: "Light theme", icon: Sun },
  dark: { label: "Dark theme", icon: Moon },
};

const controlSurface =
  "flex h-7 items-center gap-1.5 rounded-full bg-tint-faint px-2 text-xs text-foreground transition-colors hover:bg-tint";

function CompactMenu({
  label,
  icon: IconComp,
  value,
  options,
  onValueChange,
}: {
  label: string;
  icon: Icon;
  value: string;
  options: ReadonlyArray<{ value: string; label: string }>;
  onValueChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const current = options.find((option) => option.value === value);
  return (
    <Menu
      side="bottom"
      align="end"
      open={open}
      onOpenChange={setOpen}
      groups={[
        {
          label,
          items: [
            {
              type: "radio",
              id: label.toLowerCase(),
              value,
              onValueChange: (next) => {
                onValueChange(next);
                setOpen(false);
              },
              options: [...options],
            },
          ],
        },
      ]}
      trigger={
        <button
          type="button"
          aria-label={`${label}: ${current?.label ?? value}`}
          className={cn(controlSurface, "w-full")}
        >
          <IconComp
            weight="bold"
            className="size-3.5 shrink-0 text-muted-foreground"
            aria-hidden="true"
          />
          <span className="min-w-0 flex-1 truncate text-start">
            {current?.label ?? value}
          </span>
          <CaretDown
            weight="bold"
            className="size-2.5 shrink-0 text-muted-foreground"
            aria-hidden="true"
          />
        </button>
      }
    />
  );
}

/** Compact theme and environment controls riding on the canvas beside the demo. */
export const CanvasStyleControls = memo(function CanvasStyleControls({
  themeMode,
  onThemeModeChange,
  style,
  onStylePatch,
  languageCode,
  onLanguageChange,
  reduced,
  onMotionChange,
}: CanvasStyleControlsProps) {
  const theme = themeMeta[themeMode];
  const nextTheme: PreviewThemeMode =
    themeMode === "system" ? "light" : themeMode === "light" ? "dark" : "system";
  const brandHex = brandHexForStyle(style);
  const brandForeground = brandForColor(brandHex).foreground;

  const commitRadius = (raw: string, input?: HTMLInputElement) => {
    if (raw.trim() === "") {
      return;
    }
    const next = Number(raw);
    if (!Number.isFinite(next)) {
      return;
    }
    const radius = Math.min(RADIUS_MAX, Math.max(RADIUS_MIN, Math.round(next)));
    if (input && Number(raw) !== radius) {
      input.value = String(radius);
    }
    onStylePatch({ radius });
  };

  return (
    <div
      data-canvas-controls
      data-testid="canvas-style-controls"
      aria-label="Theme and environment"
      onPointerDown={(event) => event.stopPropagation()}
      className="absolute end-2 top-2 z-30 flex w-32 flex-col gap-1.5 rounded-2xl bg-surface-raised p-1.5 shadow-[0_8px_24px_rgba(0,0,0,0.16),0_1px_2px_rgba(0,0,0,0.1)] lg:end-3.5 lg:top-3.5"
    >
      <div className="flex items-center gap-1">
        <Tooltip content={`${theme.label}; click for ${themeMeta[nextTheme].label}`}>
          <button
            type="button"
            aria-label={`${theme.label}; switch to ${themeMeta[nextTheme].label}`}
            onClick={() => onThemeModeChange(nextTheme)}
            className="flex size-7 shrink-0 items-center justify-center rounded-full bg-tint-faint text-muted-foreground transition-[background-color,color,scale] duration-150 ease-ui-out hover:bg-tint hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring active:scale-[0.96]"
          >
            <theme.icon weight="fill" className="size-3.5" aria-hidden="true" />
          </button>
        </Tooltip>
        <Tooltip content="Brand colour">
          <label
            className="relative flex size-7 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-full shadow-[inset_0_0_0_1px_rgb(0_0_0/0.14)] transition-transform active:scale-[0.96]"
            style={{ backgroundColor: brandHex, color: brandForeground }}
          >
            <input
              type="color"
              aria-label="Brand colour"
              value={brandHex}
              onChange={(event) => onStylePatch({ brand: event.target.value })}
              className="absolute inset-0 size-full cursor-pointer opacity-0"
            />
            <Palette
              weight="fill"
              className="pointer-events-none relative size-3.5"
              aria-hidden="true"
            />
          </label>
        </Tooltip>
        <label
          className={cn(controlSurface, "min-w-0 flex-1 px-1.5")}
          title="Corner radius"
        >
          <input
            type="number"
            inputMode="numeric"
            min={RADIUS_MIN}
            max={RADIUS_MAX}
            step={1}
            aria-label="Corner radius"
            key={style.radius}
            defaultValue={style.radius}
            onChange={(event) => commitRadius(event.target.value, event.currentTarget)}
            onBlur={(event) => {
              event.currentTarget.value = String(style.radius);
            }}
            className="w-full min-w-0 [appearance:textfield] bg-transparent text-center font-mono text-xs text-foreground tabular-nums outline-none [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
          />
          <span className="shrink-0 text-[0.625rem] text-muted-foreground">px</span>
        </label>
      </div>

      <CompactMenu
        label="Font"
        icon={TextAa}
        value={style.font}
        options={STYLE_FONTS.map((font) => ({ value: font.value, label: font.label }))}
        onValueChange={(value) => {
          const font = STYLE_FONTS.find((option) => option.value === value);
          if (font) {
            onStylePatch({ font: font.value });
          }
        }}
      />
      <CompactMenu
        label="Language"
        icon={Globe}
        value={languageCode}
        options={languageChoices}
        onValueChange={(next) => onLanguageChange(next, false)}
      />

      <div className="flex h-8 items-center justify-between gap-2 rounded-full bg-tint-faint ps-2.5 pe-1">
        <span className="text-xs text-muted-foreground">Reduced</span>
        <Switch
          aria-label="Reduce motion"
          checked={reduced}
          onCheckedChange={onMotionChange}
        />
      </div>
    </div>
  );
});
