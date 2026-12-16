"use client";

import {
  CaretDown,
  Globe,
  Minus,
  Moon,
  Palette,
  Plus,
  Rows,
  Sun,
  TextAa,
} from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import { memo, useState, useSyncExternalStore } from "react";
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
  skeletonActive: boolean;
  skeletonAvailable: boolean;
  onSkeletonChange: (active: boolean) => void;
};

type LightDarkTheme = Exclude<PreviewThemeMode, "system">;

const themeMeta: Record<LightDarkTheme, { label: string; icon: Icon }> = {
  light: { label: "Light theme", icon: Sun },
  dark: { label: "Dark theme", icon: Moon },
};

const subscribePageTheme = (notify: () => void) => {
  const observer = new MutationObserver(notify);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["class"],
  });
  return () => observer.disconnect();
};
const readPageTheme = (): LightDarkTheme =>
  document.documentElement.classList.contains("dark") ? "dark" : "light";
const readServerTheme = (): LightDarkTheme => "light";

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
      side="top"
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
  skeletonActive,
  skeletonAvailable,
  onSkeletonChange,
}: CanvasStyleControlsProps) {
  const pageTheme = useSyncExternalStore(
    subscribePageTheme,
    readPageTheme,
    readServerTheme,
  );
  const currentTheme: LightDarkTheme = themeMode === "system" ? pageTheme : themeMode;
  const theme = themeMeta[currentTheme];
  const nextTheme: LightDarkTheme = currentTheme === "light" ? "dark" : "light";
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
    setRadius(radius);
  };
  const setRadius = (radius: number) => {
    onStylePatch({
      radius: Math.min(RADIUS_MAX, Math.max(RADIUS_MIN, Math.round(radius))),
    });
  };

  return (
    <div
      data-canvas-controls
      data-testid="canvas-style-controls"
      aria-label="Theme and environment"
      onPointerDown={(event) => event.stopPropagation()}
      className="absolute end-2 bottom-16 z-30 flex w-32 flex-col gap-1.5 rounded-2xl bg-surface-raised p-1.5 shadow-[0_8px_24px_rgba(0,0,0,0.16),0_1px_2px_rgba(0,0,0,0.1)] lg:end-3.5 lg:bottom-3.5"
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
        <Tooltip
          content={skeletonAvailable ? "Toggle skeleton loading" : "No skeleton variant"}
        >
          <button
            type="button"
            aria-label="Toggle skeleton loading"
            aria-pressed={skeletonActive}
            disabled={!skeletonAvailable}
            onClick={() => onSkeletonChange(!skeletonActive)}
            className={cn(
              "flex size-7 shrink-0 items-center justify-center rounded-full transition-[background-color,color,scale] duration-150 ease-ui-out focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring active:scale-[0.96] disabled:opacity-35",
              skeletonActive
                ? "bg-foreground text-background"
                : "bg-tint-faint text-muted-foreground hover:bg-tint hover:text-foreground",
            )}
          >
            <Rows weight="bold" className="size-3.5" aria-hidden="true" />
          </button>
        </Tooltip>
      </div>

      <div className={cn(controlSurface, "px-1")} title="Corner radius">
        <button
          type="button"
          aria-label="Decrease corner radius"
          disabled={style.radius <= RADIUS_MIN}
          onClick={() => setRadius(style.radius - 1)}
          className="flex size-5 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-tint hover:text-foreground disabled:opacity-35"
        >
          <Minus weight="bold" className="size-3" aria-hidden="true" />
        </button>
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
        <button
          type="button"
          aria-label="Increase corner radius"
          disabled={style.radius >= RADIUS_MAX}
          onClick={() => setRadius(style.radius + 1)}
          className="flex size-5 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-tint hover:text-foreground disabled:opacity-35"
        >
          <Plus weight="bold" className="size-3" aria-hidden="true" />
        </button>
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
