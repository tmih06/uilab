"use client";

import {
  ArrowCounterClockwise,
  CaretDown,
  CaretLeft,
  CaretRight,
  CaretUpDown,
  Crosshair,
  Eye,
  EyeSlash,
  Minus,
  Plus,
  SlidersHorizontal,
  Swatches,
  X,
} from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import { memo, useEffect, useRef, useState } from "react";
import { Button, IconButton } from "@/components/ui/action-button";
import { Switch } from "@/components/ui/choice-controls";
import { fieldClasses } from "@/components/ui/field";
import { Slider } from "@/components/ui/range-slider";
import { Segmented } from "@/components/ui/segmented-control";
import { Select } from "@/components/ui/select-field";
import { TextArea, TextField } from "@/components/ui/text-field";
import { Tooltip } from "@/components/ui/tooltip-hint";
import { openCommandMenu } from "@/lib/command-menu-event";
import {
  MAX_GAP_PX,
  MAX_PADDING_PX,
  MAX_RADIUS_PX,
  MAX_SIZE_PX,
  clampPx,
} from "@/lib/inspect-box";
import type { ShadowPreset } from "@/lib/inspect-box";
import { capitalise, controlTabs, visibleControls } from "@/lib/playground";
import type { Control, PlaygroundProps, PlaygroundValues } from "@/lib/playground";
import { JSON_PREFIX, NULL_SENTINEL } from "@/lib/playground-schema";
import {
  BRAND_PRESETS,
  DEFAULT_STYLE,
  RADIUS_MAX,
  RADIUS_MIN,
  STYLE_FONTS,
  TEXT_SCALE_MAX,
  TEXT_SCALE_MIN,
  brandForHue,
  brandPresetId,
  isDefaultStyle,
} from "@/lib/playground-style";
import type { PlaygroundStyle } from "@/lib/playground-style";
import { scrolling } from "@/lib/recipes";
import { cn } from "@/lib/utils";
import type { InspectSelection, SizePatch } from "./inspect-overlay";
import { languageChoices } from "./preview-language";
import type { PreviewThemeMode } from "./preview-tools";

export type PlaygroundPanelProps = {
  name: string;
  controls: ReadonlyArray<Control>;
  values: PlaygroundValues;
  onControlChange: (key: string, value: string | number | boolean) => void;
  variants: ReadonlyArray<string>;
  variant: string;
  onVariantChange: (next: string, keyboard: boolean) => void;
  languageCode: string;
  onLanguageChange: (next: string, keyboard: boolean) => void;
  themeMode: PreviewThemeMode;
  onThemeModeChange: (mode: PreviewThemeMode) => void;
  reduced: boolean;
  onMotionChange: (reduced: boolean) => void;
  style: PlaygroundStyle;
  onStylePatch: (patch: Partial<PlaygroundStyle>) => void;
  onResetStyle: () => void;
  responsive: { radius: boolean; brand: boolean };
  selection: InspectSelection | null;
  onSizePatch: (patch: SizePatch) => void;
  onResetElement: () => void;
  onClearSelection: () => void;
  onLayerEditingChange: (editing: boolean) => void;
  overrideCount: number;
  onResetOverrides: () => void;
  hasPropertyOverrides?: boolean;
  onResetProperties?: () => void;
  snapshotRaw?: PlaygroundProps;
  onResetAll: () => void;
  onSwitchComponent?: () => void;
  previousComponent?: { name: string; onSelect: () => void };
  nextComponent?: { name: string; onSelect: () => void };
};

const themeChoices: Array<{ value: PreviewThemeMode; label: string }> = [
  { value: "system", label: "System" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
];

const choices = <T extends string>(values: ReadonlyArray<T>) =>
  values.map((value) => ({ value, label: value }));

const COMPACT_SEGMENTED =
  "w-full [&>button]:min-w-0 [&>button]:flex-1 [&>button]:px-1.5 [&>button]:text-xs";

function fitsSingleRow(labels: ReadonlyArray<string>): boolean {
  if (labels.length <= 3 && labels.every((l) => l.length <= 9)) {
    return true;
  }
  if (labels.length === 4 && labels.every((l) => l.length <= 7)) {
    return true;
  }
  return labels.length <= 5 && labels.every((l) => l.length <= 4);
}

/**
 * Right workbench Design Inspector:
 * Pure design controls (live generated code lives in Section 2 #usage below).
 * Shows the Selected Layer customizer at top when a layer is picked, followed by
 * Component Props, Frame & Canvas, Theme Tokens, and Environment.
 */
export const PlaygroundPanel = memo(function PlaygroundPanel({
  name,
  controls,
  values,
  onControlChange,
  variants,
  variant,
  onVariantChange,
  languageCode,
  onLanguageChange,
  themeMode,
  onThemeModeChange,
  reduced,
  onMotionChange,
  style,
  onStylePatch,
  onResetStyle,
  responsive,
  selection,
  onSizePatch,
  onResetElement,
  onClearSelection,
  onLayerEditingChange,
  overrideCount,
  onResetOverrides,
  hasPropertyOverrides,
  onResetProperties,
  snapshotRaw,
  onResetAll,
  onSwitchComponent,
  previousComponent,
  nextComponent,
}: PlaygroundPanelProps) {
  const visible = visibleControls(controls, variant);
  const groups = controlTabs(visible);
  const scrollRef = useRef<HTMLDivElement>(null);
  const selectedEl = selection?.element ?? null;

  useEffect(() => {
    if (selectedEl) {
      scrollRef.current?.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, [selectedEl]);

  return (
    <aside
      aria-label="Component inspector"
      className="flex min-h-0 flex-1 flex-col overflow-hidden"
    >
      {/* Mobile component switcher header */}
      <div className="pg-sheet-body pg-sheet-name flex shrink-0 items-center gap-1 px-3 pt-2 pb-1 lg:hidden">
        <Tooltip content="Switch component">
          <Button
            variant="quiet"
            onClick={onSwitchComponent ?? openCommandMenu}
            aria-haspopup="dialog"
            aria-label="Switch component"
            className="h-7 min-w-0 flex-1 justify-start gap-1.5 px-1.5 text-[0.875rem] font-medium text-foreground"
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
            className="hidden h-7 w-7 shrink-0 sm:inline-flex"
          />
        )}
        {nextComponent && (
          <IconButton
            icon={CaretRight}
            iconWeight="bold"
            label={`Next component: ${nextComponent.name}`}
            tooltip={`Next: ${nextComponent.name}`}
            onClick={nextComponent.onSelect}
            className="hidden h-7 w-7 shrink-0 sm:inline-flex"
          />
        )}
      </div>

      {/* Top Inspector Header */}
      <div className="flex shrink-0 items-center justify-between gap-2 px-3 pt-2.5 pb-2">
        <span className="flex items-center gap-1.5 px-1 text-xs font-medium text-foreground">
          <SlidersHorizontal
            weight="bold"
            className="size-3.5 text-muted-foreground"
            aria-hidden="true"
          />
          Design
        </span>
        <Tooltip content="Reset all changes">
          <Button
            variant="quiet"
            onClick={onResetAll}
            className="h-7 shrink-0 gap-1 px-2 text-xs text-muted-foreground hover:text-foreground"
          >
            <ArrowCounterClockwise
              weight="bold"
              className="size-3.5"
              aria-hidden="true"
            />
            <span>Reset</span>
          </Button>
        </Tooltip>
      </div>

      <div
        ref={scrollRef}
        className={cn(
          "pg-sheet-body",
          scrolling.y,
          "flex min-h-0 flex-1 flex-col gap-2 px-3 pb-4",
        )}
      >
        {/* 1. Selected Layer Customizer */}
        {selection ? (
          <InspectorSection
            title="Layer"
            icon={Crosshair}
            badge={selection.label}
            defaultOpen
            action={
              <div className="flex items-center gap-0.5">
                <Tooltip content={selection.hidden ? "Show layer" : "Hide layer"}>
                  <button
                    type="button"
                    aria-label={selection.hidden ? "Show layer" : "Hide layer"}
                    onClick={() => onSizePatch({ hidden: !selection.hidden })}
                    className={cn(
                      "flex size-5 items-center justify-center rounded-full transition-colors hover:bg-tint hover:text-foreground",
                      selection.hidden ? "text-brand" : "text-muted-foreground",
                    )}
                  >
                    {selection.hidden ? (
                      <EyeSlash weight="bold" className="size-3" aria-hidden="true" />
                    ) : (
                      <Eye weight="bold" className="size-3" aria-hidden="true" />
                    )}
                  </button>
                </Tooltip>
                {selection.hasOverrides && (
                  <button
                    type="button"
                    aria-label="Reset layer overrides"
                    onClick={onResetElement}
                    className="rounded-full px-1.5 py-0.5 text-[0.6875rem] text-muted-foreground transition-colors hover:bg-tint hover:text-foreground"
                  >
                    Reset
                  </button>
                )}
                <button
                  type="button"
                  aria-label="Clear selected layer"
                  onClick={onClearSelection}
                  className="flex size-5 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-tint hover:text-foreground"
                >
                  <X weight="bold" className="size-3" aria-hidden="true" />
                </button>
              </div>
            }
          >
            <LayerCustomizer
              key={selection.pathKey}
              selection={selection}
              onPatch={onSizePatch}
              onEditingChange={onLayerEditingChange}
            />
          </InspectorSection>
        ) : overrideCount > 0 ? (
          <div className="flex items-center justify-between gap-2 rounded-xl bg-tint-faint px-3 py-2">
            <span className="text-xs text-muted-foreground">
              {overrideCount} layer {overrideCount === 1 ? "override" : "overrides"}{" "}
              active
            </span>
            <button
              type="button"
              onClick={onResetOverrides}
              className="rounded-full px-2 py-0.5 text-xs font-medium text-foreground transition-colors hover:bg-tint"
            >
              Clear
            </button>
          </div>
        ) : null}

        {/* 2. Component Props */}
        <InspectorSection
          title="Properties"
          icon={SlidersHorizontal}
          badge={visible.length > 0 ? String(visible.length) : undefined}
          defaultOpen
          action={
            hasPropertyOverrides && onResetProperties ? (
              <button
                type="button"
                aria-label="Reset properties"
                onClick={onResetProperties}
                className="rounded-full px-1.5 py-0.5 text-[0.6875rem] text-muted-foreground transition-colors hover:bg-tint hover:text-foreground"
              >
                Reset
              </button>
            ) : undefined
          }
        >
          <div className="flex flex-col gap-3.5">
            {variants.length > 1 &&
              (fitsSingleRow(variants) ? (
                <Setting label="Example">
                  <Segmented
                    label="Example"
                    options={choices(variants)}
                    value={variant}
                    onValueChange={(next, { keyboard }) =>
                      onVariantChange(next, keyboard)
                    }
                    className={COMPACT_SEGMENTED}
                  />
                </Setting>
              ) : (
                <Select
                  label="Example"
                  options={choices(variants)}
                  value={variant}
                  onValueChange={(next) => onVariantChange(next, false)}
                />
              ))}
            {groups.length > 0 ? (
              groups.map((group) => (
                <div key={group.id} className="flex flex-col gap-3">
                  {groups.length > 1 && (
                    <p className="px-0.5 text-[0.6875rem] font-medium tracking-wide text-muted-foreground/80 uppercase">
                      {group.label}
                    </p>
                  )}
                  {group.controls.map((control) => (
                    <ControlField
                      key={control.key}
                      control={control}
                      value={values[control.key]}
                      rawSample={
                        control.prop ? snapshotRaw?.[control.prop.name] : undefined
                      }
                      onChange={(value) => onControlChange(control.key, value)}
                    />
                  ))}
                </div>
              ))
            ) : (
              <p className="px-0.5 text-xs text-muted-foreground">
                {controls.length > 0
                  ? "No prop controls in this example."
                  : "Pick any layer on the canvas or left panel to tweak colors, spacing, typography, and shadows."}
              </p>
            )}
          </div>
        </InspectorSection>

        {/* 3. Theme Tokens */}
        <InspectorSection
          title="Theme"
          icon={Swatches}
          defaultOpen
          action={
            !isDefaultStyle(style) || themeMode !== "system" ? (
              <button
                type="button"
                aria-label="Reset theme"
                onClick={() => {
                  onResetStyle();
                  onThemeModeChange("system");
                }}
                className="rounded-full px-1.5 py-0.5 text-[0.6875rem] text-muted-foreground transition-colors hover:bg-tint hover:text-foreground"
              >
                Reset
              </button>
            ) : undefined
          }
        >
          <div className="flex flex-col gap-3.5">
            <Setting label="Appearance">
              <Segmented
                label="Theme"
                options={themeChoices}
                value={themeMode}
                onValueChange={(next) => onThemeModeChange(next)}
              />
            </Setting>
            {!responsive.radius && !responsive.brand && (
              <p className="px-0.5 text-xs text-muted-foreground">
                Radius and brand don&rsquo;t change anything here — all pills, neutral
                palette.
              </p>
            )}
            <div className="flex flex-col gap-2">
              <span className="px-0.5 text-xs text-muted-foreground">Brand</span>
              <div className="flex flex-wrap items-center gap-1.5">
                {BRAND_PRESETS.map((preset) => {
                  const active = brandPresetId(style) === preset.id;
                  const swatch = brandForHue(preset.hue).light.brand;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      aria-label={preset.label}
                      aria-pressed={active}
                      onClick={() => onStylePatch({ hue: preset.hue })}
                      className={cn(
                        "flex h-7 items-center gap-1.5 rounded-full px-2.5 text-xs transition-colors",
                        active
                          ? "bg-foreground text-background"
                          : "bg-surface-raised text-muted-foreground hover:text-foreground",
                      )}
                    >
                      <span
                        aria-hidden="true"
                        className="size-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: swatch }}
                      />
                      <span>{preset.label}</span>
                    </button>
                  );
                })}
              </div>
              <Slider
                label="Hue"
                value={style.hue}
                defaultValue={DEFAULT_STYLE.hue}
                min={0}
                max={359}
                step={1}
                format={(value) => `${value}°`}
                onValueChange={(value) => onStylePatch({ hue: value })}
              />
              {!responsive.brand && responsive.radius && (
                <p className="px-0.5 text-xs text-muted-foreground">
                  Nothing here uses the brand color.
                </p>
              )}
            </div>
            <div className="flex flex-col gap-2">
              <Slider
                label="Corner radius"
                value={style.radius}
                defaultValue={DEFAULT_STYLE.radius}
                min={RADIUS_MIN}
                max={RADIUS_MAX}
                step={2}
                format={(value) => `${value}px`}
                onValueChange={(value) => onStylePatch({ radius: value })}
              />
              {!responsive.radius && responsive.brand && (
                <p className="px-0.5 text-xs text-muted-foreground">
                  Buttons here are fully round — radius affects cards and panels.
                </p>
              )}
            </div>
            <Setting label="Font">
              <Segmented
                label="Font"
                options={STYLE_FONTS.map((font) => ({
                  value: font.value,
                  label: font.label,
                }))}
                value={style.font}
                onValueChange={(next) => onStylePatch({ font: next })}
                className={COMPACT_SEGMENTED}
              />
            </Setting>
            <Slider
              label="Text scale"
              value={style.textScale}
              defaultValue={DEFAULT_STYLE.textScale}
              min={TEXT_SCALE_MIN}
              max={TEXT_SCALE_MAX}
              step={5}
              format={(value) => `${value}%`}
              onValueChange={(value) => onStylePatch({ textScale: value })}
            />
          </div>
        </InspectorSection>

        {/* 4. Environment */}
        <InspectorSection title="Environment" icon={Eye} defaultOpen={false}>
          <div className="flex flex-col gap-3">
            <Setting label="Language">
              <Segmented
                label="Language"
                options={languageChoices}
                value={languageCode}
                onValueChange={(next, { keyboard }) => onLanguageChange(next, keyboard)}
              />
            </Setting>
            <Setting label="Motion">
              <Segmented
                label="Motion"
                options={choices(["System", "Reduced"] as const)}
                value={reduced ? "Reduced" : "System"}
                onValueChange={(next) => onMotionChange(next === "Reduced")}
              />
            </Setting>
          </div>
        </InspectorSection>
      </div>
    </aside>
  );
});

function InspectorSection({
  title,
  icon: IconComp,
  badge,
  action,
  defaultOpen = true,
  children,
}: {
  title: string;
  icon: Icon;
  badge?: string;
  action?: React.ReactNode;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section className="rounded-xl bg-tint-faint">
      <div className="flex items-center gap-1 px-2.5 py-2">
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
          className="flex min-w-0 flex-1 items-center gap-1.5 text-start text-xs font-medium text-foreground focus-visible:outline-none"
        >
          <CaretDown
            weight="bold"
            aria-hidden="true"
            className={cn(
              "size-3 shrink-0 text-muted-foreground transition-transform duration-150 motion-reduce:transition-none",
              !open && "-rotate-90 rtl:rotate-90",
            )}
          />
          <IconComp
            weight="bold"
            aria-hidden="true"
            className="size-3.5 shrink-0 text-muted-foreground"
          />
          <span className="truncate">{title}</span>
          {badge && (
            <span className="min-w-0 truncate rounded-full bg-tint px-1.5 py-px font-mono text-[0.625rem] font-normal text-muted-foreground tabular-nums">
              {badge}
            </span>
          )}
        </button>
        {action}
      </div>
      {open && <div className="px-2.5 pt-0.5 pb-3">{children}</div>}
    </section>
  );
}

type SizeDraftKey = "width" | "height" | "top" | "right" | "bottom" | "left";

const FILL_SWATCHES: ReadonlyArray<{ label: string; value: string; preview: string }> = [
  { label: "Auto", value: "", preview: "transparent" },
  { label: "Surface", value: "var(--surface)", preview: "var(--surface)" },
  { label: "Inset", value: "var(--surface-inset)", preview: "var(--surface-inset)" },
  { label: "Raised", value: "var(--surface-raised)", preview: "var(--surface-raised)" },
  { label: "Brand", value: "var(--brand)", preview: "var(--brand)" },
  { label: "Positive", value: "var(--positive)", preview: "var(--positive)" },
  { label: "Warning", value: "var(--warning)", preview: "var(--warning)" },
  { label: "Negative", value: "var(--negative)", preview: "var(--negative)" },
];

const TEXT_SWATCHES: ReadonlyArray<{ label: string; value: string; preview: string }> = [
  { label: "Auto", value: "", preview: "transparent" },
  { label: "Ink", value: "var(--foreground)", preview: "var(--foreground)" },
  {
    label: "Muted",
    value: "var(--muted-foreground)",
    preview: "var(--muted-foreground)",
  },
  { label: "Brand", value: "var(--brand)", preview: "var(--brand)" },
  { label: "Positive", value: "var(--positive)", preview: "var(--positive)" },
  { label: "Negative", value: "var(--negative)", preview: "var(--negative)" },
];

const SHADOW_OPTIONS: Array<{ value: ShadowPreset; label: string }> = [
  { value: "none", label: "None" },
  { value: "sm", label: "Sm" },
  { value: "md", label: "Md" },
  { value: "lg", label: "Lg" },
];

const WEIGHT_OPTIONS: Array<{ value: string; label: string }> = [
  { value: "400", label: "Reg" },
  { value: "500", label: "Med" },
  { value: "600", label: "Semi" },
  { value: "700", label: "Bold" },
];

const RADIUS_CHIPS = [
  { label: "0", value: 0 },
  { label: "8", value: 8 },
  { label: "16", value: 16 },
  { label: "Full", value: 9999 },
] as const;

function SwatchRow({
  label,
  value,
  swatches,
  onChange,
}: {
  label: string;
  value: string;
  swatches: ReadonlyArray<{ label: string; value: string; preview: string }>;
  onChange: (next: string) => void;
}) {
  const customHex = value.startsWith("#") ? value : "#3b82f6";
  return (
    <div className="flex flex-col gap-1.5">
      <span className="px-0.5 text-[0.6875rem] text-muted-foreground">{label}</span>
      <div className="flex flex-wrap items-center gap-1.5">
        {swatches.map((swatch) => {
          const active = value === swatch.value;
          return (
            <Tooltip key={swatch.label} content={swatch.label}>
              <button
                type="button"
                aria-label={`${label}: ${swatch.label}`}
                aria-pressed={active}
                onClick={() => onChange(swatch.value)}
                className={cn(
                  "flex size-6 items-center justify-center rounded-full border transition-transform active:scale-95",
                  active
                    ? "scale-105 border-brand ring-2 ring-brand/30"
                    : "border-border hover:scale-105",
                )}
                style={{ backgroundColor: swatch.preview }}
              >
                {swatch.value === "" && (
                  <span className="h-3.5 w-px rotate-45 bg-muted-foreground/60" />
                )}
              </button>
            </Tooltip>
          );
        })}
        <Tooltip content={`Custom ${label.toLowerCase()}`}>
          <label className="relative flex size-6 cursor-pointer items-center justify-center overflow-hidden rounded-full border border-border bg-[conic-gradient(#ef4444,#eab308,#22c55e,#3b82f6,#a855f7,#ef4444)]">
            <input
              type="color"
              aria-label={`Custom ${label}`}
              value={customHex}
              onChange={(event) => onChange(event.target.value)}
              className="absolute inset-0 cursor-pointer opacity-0"
            />
          </label>
        </Tooltip>
      </div>
    </div>
  );
}

/**
 * Optimistic local layer editor: slider/picker edits stay instant in local state
 * and automatically enable Clean Preview (fading canvas wireframes out while
 * scrubbing) so visual changes are 100% unobstructed and lag-free.
 */
function LayerCustomizer({
  selection,
  onPatch,
  onEditingChange,
}: {
  selection: InspectSelection;
  onPatch: (patch: SizePatch) => void;
  onEditingChange: (editing: boolean) => void;
}) {
  const [draft, setDraft] = useState({
    text: selection.editableText ?? "",
    backgroundColor: selection.backgroundColor,
    color: selection.color,
    fontSize: selection.fontSize,
    fontWeight: selection.fontWeight,
    borderWidth: selection.borderWidth,
    borderRadius: selection.borderRadius,
    opacity: selection.opacity,
    shadow: selection.shadow || "none",
    gap: selection.gap ?? 0,
  });
  const [focused, setFocused] = useState<SizeDraftKey | null>(null);
  const [raw, setRaw] = useState("");
  const endEditTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(
    () => () => {
      if (endEditTimer.current) {
        clearTimeout(endEditTimer.current);
      }
      onEditingChange(false);
    },
    [onEditingChange],
  );

  const pulseEditing = () => {
    onEditingChange(true);
    if (endEditTimer.current) {
      clearTimeout(endEditTimer.current);
    }
    endEditTimer.current = setTimeout(() => onEditingChange(false), 650);
  };

  const apply = (patch: SizePatch) => {
    pulseEditing();
    setDraft((prev) => ({
      ...prev,
      ...(patch.text !== undefined && { text: patch.text }),
      ...(patch.backgroundColor !== undefined && {
        backgroundColor: patch.backgroundColor,
      }),
      ...(patch.color !== undefined && { color: patch.color }),
      ...(patch.fontSize !== undefined && { fontSize: patch.fontSize }),
      ...(patch.fontWeight !== undefined && { fontWeight: patch.fontWeight }),
      ...(patch.borderWidth !== undefined && { borderWidth: patch.borderWidth }),
      ...(patch.borderRadius !== undefined && { borderRadius: patch.borderRadius }),
      ...(patch.opacity !== undefined && { opacity: patch.opacity }),
      ...(patch.shadow !== undefined && { shadow: patch.shadow }),
      ...(patch.gap !== undefined && { gap: patch.gap }),
    }));
    onPatch(patch);
  };

  const commitSize = (value: string, patchKey: keyof SizePatch) => {
    setRaw(value);
    const parsed = Number.parseInt(value, 10);
    if (Number.isFinite(parsed) && parsed >= 0) {
      const max =
        patchKey === "width" || patchKey === "height" ? MAX_SIZE_PX : MAX_PADDING_PX;
      apply({ [patchKey]: clampPx(parsed, max) });
    }
  };

  const sizeField = (
    label: string,
    key: SizeDraftKey,
    patchKey: keyof SizePatch,
    measured: number,
  ) => (
    <TextField
      label={label}
      inputMode="numeric"
      value={focused === key ? raw : String(measured)}
      onChange={(event) => commitSize(event.target.value, patchKey)}
      onFocus={() => {
        setFocused(key);
        setRaw(String(measured));
      }}
      onBlur={() => setFocused(null)}
    />
  );

  const normalizedWeight = String(
    draft.fontWeight >= 700
      ? 700
      : draft.fontWeight >= 600
        ? 600
        : draft.fontWeight >= 500
          ? 500
          : 400,
  );

  return (
    <div className="flex flex-col gap-3.5">
      {selection.hidden && (
        <p className="rounded-lg bg-tint px-2.5 py-1.5 text-xs text-muted-foreground">
          Hidden on canvas — click the eye above to restore.
        </p>
      )}

      {selection.editableText !== null && (
        <TextField
          label="Text"
          value={draft.text}
          onChange={(event) => apply({ text: event.target.value })}
        />
      )}

      <SwatchRow
        label="Fill"
        value={draft.backgroundColor}
        swatches={FILL_SWATCHES}
        onChange={(backgroundColor) => apply({ backgroundColor })}
      />

      {selection.isTextCapable && (
        <>
          <SwatchRow
            label="Text color"
            value={draft.color}
            swatches={TEXT_SWATCHES}
            onChange={(color) => apply({ color })}
          />
          <Slider
            label="Font size"
            value={Math.min(36, Math.max(10, draft.fontSize))}
            defaultValue={selection.fontSize}
            min={10}
            max={36}
            step={1}
            format={(value) => `${value}px`}
            onValueChange={(fontSize) => apply({ fontSize })}
          />
          <Setting label="Weight">
            <Segmented
              label="Font weight"
              options={WEIGHT_OPTIONS}
              value={normalizedWeight}
              onValueChange={(next) => apply({ fontWeight: Number(next) })}
              className={COMPACT_SEGMENTED}
            />
          </Setting>
        </>
      )}

      <div className="flex flex-col gap-2">
        <Slider
          label="Radius"
          value={Math.min(MAX_RADIUS_PX, draft.borderRadius)}
          defaultValue={selection.borderRadius}
          min={0}
          max={MAX_RADIUS_PX}
          step={1}
          format={() => (draft.borderRadius >= 9999 ? "Full" : `${draft.borderRadius}px`)}
          onValueChange={(borderRadius) => apply({ borderRadius })}
        />
        <div className="flex items-center gap-1">
          {RADIUS_CHIPS.map((chip) => {
            const active =
              chip.value >= 9999
                ? draft.borderRadius >= 9999
                : draft.borderRadius === chip.value;
            return (
              <button
                key={chip.label}
                type="button"
                onClick={() => apply({ borderRadius: chip.value })}
                className={cn(
                  "h-6 flex-1 rounded-full font-mono text-[0.6875rem] transition-colors",
                  active
                    ? "bg-foreground text-background"
                    : "bg-surface-raised text-muted-foreground hover:text-foreground",
                )}
              >
                {chip.label}
              </button>
            );
          })}
        </div>
      </div>

      <Slider
        label="Border"
        value={Math.min(6, draft.borderWidth)}
        defaultValue={selection.borderWidth}
        min={0}
        max={6}
        step={1}
        format={(value) => `${value}px`}
        onValueChange={(borderWidth) => apply({ borderWidth })}
      />

      <Slider
        label="Opacity"
        value={draft.opacity}
        defaultValue={100}
        min={0}
        max={100}
        step={5}
        format={(value) => `${value}%`}
        onValueChange={(opacity) => apply({ opacity })}
      />

      <Setting label="Shadow">
        <Segmented
          label="Shadow"
          options={SHADOW_OPTIONS}
          value={draft.shadow}
          onValueChange={(shadow) => apply({ shadow })}
          className={COMPACT_SEGMENTED}
        />
      </Setting>

      {selection.isLayoutContainer && (
        <Slider
          label="Gap"
          value={Math.min(MAX_GAP_PX, draft.gap)}
          defaultValue={selection.gap ?? 0}
          min={0}
          max={MAX_GAP_PX}
          step={2}
          format={(value) => `${value}px`}
          onValueChange={(gap) => apply({ gap })}
        />
      )}

      <div className="grid grid-cols-2 gap-2">
        {sizeField("W", "width", "width", selection.width)}
        {sizeField("H", "height", "height", selection.height)}
      </div>

      <div className="flex flex-col gap-1.5">
        <span className="px-0.5 text-[0.6875rem] text-muted-foreground">Padding</span>
        <div className="grid grid-cols-2 gap-2">
          {sizeField("Top", "top", "paddingTop", selection.padding.top)}
          {sizeField("Right", "right", "paddingRight", selection.padding.right)}
          {sizeField("Bottom", "bottom", "paddingBottom", selection.padding.bottom)}
          {sizeField("Left", "left", "paddingLeft", selection.padding.left)}
        </div>
      </div>
    </div>
  );
}

function Setting({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-1.5">
      <span aria-hidden="true" className="px-0.5 text-xs text-muted-foreground">
        {label}
      </span>
      {children}
    </div>
  );
}

function NullToggle({ isNull, onToggle }: { isNull: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={isNull}
      onClick={onToggle}
      className={cn(
        "rounded-full px-1.5 py-px font-mono text-[0.625rem] transition-colors",
        isNull
          ? "bg-foreground text-background"
          : "bg-tint text-muted-foreground hover:bg-tint-strong hover:text-foreground",
      )}
    >
      null
    </button>
  );
}

function NumberControl({
  control,
  value,
  onChange,
}: {
  control: Extract<Control, { type: "number" }>;
  value: string | number | boolean | undefined;
  onChange: (value: string | number | boolean) => void;
}) {
  const isNull = value === NULL_SENTINEL;
  const numValue = typeof value === "number" ? value : control.default;
  const step = control.step ?? 1;
  const [draft, setDraft] = useState<string | null>(null);

  const commit = (next: number) => {
    const rounded = step < 1 ? Math.round(next * 100) / 100 : next;
    onChange(rounded);
  };

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-2 px-0.5">
        <span className="text-xs text-muted-foreground">{control.label}</span>
        {control.nullable && (
          <NullToggle
            isNull={isNull}
            onToggle={() => onChange(isNull ? control.default : NULL_SENTINEL)}
          />
        )}
      </div>
      <div className={cn("flex items-center gap-1", isNull && "opacity-45")}>
        <IconButton
          size="xs"
          icon={Minus}
          iconWeight="bold"
          label={`Decrease ${control.label}`}
          disabled={isNull}
          onClick={() => commit(numValue - step)}
        />
        <input
          type="text"
          inputMode="decimal"
          aria-label={control.label}
          disabled={isNull}
          value={isNull ? "" : (draft ?? String(numValue))}
          placeholder={isNull ? "null" : undefined}
          onFocus={() => setDraft(String(numValue))}
          onBlur={() => setDraft(null)}
          onKeyDown={(event) => {
            if (event.key === "ArrowUp" || event.key === "ArrowDown") {
              event.preventDefault();
              const delta = (event.shiftKey ? 10 : 1) * step;
              commit(numValue + (event.key === "ArrowUp" ? delta : -delta));
              setDraft(null);
            }
          }}
          onChange={(event) => {
            const raw = event.target.value;
            setDraft(raw);
            const parsed = Number(raw);
            if (raw.trim() !== "" && Number.isFinite(parsed)) {
              onChange(parsed);
            }
          }}
          className={cn(
            fieldClasses({ size: "sm" }),
            "min-w-0 flex-1 text-center tabular-nums",
          )}
        />
        <IconButton
          size="xs"
          icon={Plus}
          iconWeight="bold"
          label={`Increase ${control.label}`}
          disabled={isNull}
          onClick={() => commit(numValue + step)}
        />
      </div>
      {control.description && (
        <p className="px-0.5 text-xs text-muted-foreground">{control.description}</p>
      )}
    </div>
  );
}

function serializeSampleJson(sample: unknown): string {
  if (sample === undefined) {
    return "[]";
  }
  try {
    return JSON.stringify(
      sample,
      (_key, val: unknown) => (typeof val === "function" ? undefined : val),
      2,
    );
  } catch {
    return "[]";
  }
}

function ControlField({
  control,
  value,
  rawSample,
  onChange,
}: {
  control: Control;
  value: string | number | boolean | undefined;
  rawSample?: unknown;
  onChange: (value: string | number | boolean) => void;
}) {
  const isNull = value === NULL_SENTINEL;
  const isJson = typeof value === "string" && value.startsWith(JSON_PREFIX);
  const [editingJson, setEditingJson] = useState(isJson);

  switch (control.type) {
    case "boolean":
      return (
        <div className="flex flex-col gap-1">
          <div className="flex items-center justify-between gap-2">
            <div className={cn("min-w-0 flex-1", isNull && "opacity-45")}>
              <Switch
                label={control.label}
                description={control.description}
                checked={typeof value === "boolean" ? value : control.default}
                onCheckedChange={onChange}
              />
            </div>
            {control.nullable && (
              <NullToggle
                isNull={isNull}
                onToggle={() => onChange(isNull ? control.default : NULL_SENTINEL)}
              />
            )}
          </div>
        </div>
      );
    case "text":
      return (
        <div className="flex flex-col gap-1">
          {control.nullable && (
            <div className="flex justify-end px-0.5">
              <NullToggle
                isNull={isNull}
                onToggle={() => onChange(isNull ? control.default : NULL_SENTINEL)}
              />
            </div>
          )}
          {control.multiline ? (
            <TextArea
              label={control.label}
              description={control.description}
              placeholder={isNull ? "null" : control.placeholder}
              disabled={isNull}
              value={isNull ? "" : typeof value === "string" ? value : control.default}
              rows={3}
              onChange={(event) => onChange(event.target.value)}
            />
          ) : (
            <TextField
              label={control.label}
              description={control.description}
              placeholder={isNull ? "null" : control.placeholder}
              disabled={isNull}
              value={isNull ? "" : typeof value === "string" ? value : control.default}
              onChange={(event) => onChange(event.target.value)}
            />
          )}
        </div>
      );
    case "number":
      return <NumberControl control={control} value={value} onChange={onChange} />;
    case "range":
      return (
        <div className="flex flex-col gap-1">
          <Slider
            label={control.label}
            value={typeof value === "number" ? value : control.default}
            defaultValue={control.default}
            min={control.min}
            max={control.max}
            step={control.step ?? 1}
            onValueChange={onChange}
          />
          {control.description && (
            <p className="px-0.5 text-xs text-muted-foreground">{control.description}</p>
          )}
        </div>
      );
    case "segmented": {
      const optionItems = control.options.map((option) => ({
        value: option,
        label: option === NULL_SENTINEL ? "Null" : capitalise(option),
      }));
      if (!fitsSingleRow(optionItems.map((o) => o.label))) {
        return (
          <Select
            label={control.label}
            description={control.description}
            options={optionItems}
            value={typeof value === "string" ? value : control.default}
            onValueChange={onChange}
          />
        );
      }
      return (
        <Setting label={control.label}>
          <Segmented
            label={control.label}
            options={optionItems}
            value={typeof value === "string" ? value : control.default}
            onValueChange={onChange}
            className={COMPACT_SEGMENTED}
          />
          {control.description && (
            <p className="px-0.5 text-xs text-muted-foreground">{control.description}</p>
          )}
        </Setting>
      );
    }
    case "select": {
      const jsonBody =
        typeof value === "string" && value.startsWith(JSON_PREFIX)
          ? value.slice(JSON_PREFIX.length)
          : null;
      const selectValue =
        typeof value === "string" && jsonBody === null ? value : control.default;
      const jsonText = jsonBody ?? serializeSampleJson(rawSample);
      return (
        <div className="flex flex-col gap-1.5">
          {control.prop?.isArray && (
            <div className="flex justify-end px-0.5">
              <button
                type="button"
                aria-pressed={editingJson}
                onClick={() => {
                  const next = !editingJson;
                  setEditingJson(next);
                  if (next && jsonBody === null) {
                    onChange(`${JSON_PREFIX}${serializeSampleJson(rawSample)}`);
                  } else if (!next) {
                    onChange(control.default);
                  }
                }}
                className={cn(
                  "rounded-full px-1.5 py-px font-mono text-[0.625rem] transition-colors",
                  editingJson
                    ? "bg-foreground text-background"
                    : "bg-tint text-muted-foreground hover:bg-tint-strong hover:text-foreground",
                )}
              >
                JSON
              </button>
            </div>
          )}
          <Select
            label={control.label}
            description={editingJson ? undefined : control.description}
            options={control.options.map((option) => ({
              value: option,
              label: option === NULL_SENTINEL ? "Null" : capitalise(option),
            }))}
            value={selectValue}
            onValueChange={(next) => {
              setEditingJson(false);
              onChange(next);
            }}
          />
          {editingJson && (
            <textarea
              aria-label={`${control.label} JSON`}
              rows={5}
              value={jsonText}
              onChange={(event) => onChange(`${JSON_PREFIX}${event.target.value}`)}
              className={cn(
                fieldClasses({ multiline: true }),
                "resize-y font-mono text-xs",
              )}
            />
          )}
        </div>
      );
    }
  }
}
