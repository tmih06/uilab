"use client";

import {
  ArrowCounterClockwise,
  CaretLeft,
  CaretRight,
  CaretUpDown,
  Code,
  Eye,
  PaintBrush,
  Ruler,
  Shapes,
  SlidersHorizontal,
  Swatches,
  TextT,
  ToggleLeft,
} from "@phosphor-icons/react";
import { useState, useSyncExternalStore } from "react";
import { Button, CopyButton, IconButton } from "@/components/ui/action-button";
import { Switch } from "@/components/ui/choice-controls";
import { Slider } from "@/components/ui/range-slider";
import { Segmented } from "@/components/ui/segmented-control";
import { Select } from "@/components/ui/select-field";
import { Tab, TabList, TabPanel, Tabs } from "@/components/ui/tab-panels";
import { Tooltip } from "@/components/ui/tooltip-hint";
import { TextArea, TextField } from "@/components/ui/text-field";
import {
  PREVIEW_TAB_ID,
  SIZE_TAB_ID,
  THEME_TAB_ID,
  USAGE_TAB_ID,
  capitalise,
  controlTabs,
  resolveTabId,
  visibleControls,
} from "@/lib/playground";
import type { Control, PlaygroundValues } from "@/lib/playground";
import {
  BRAND_PRESETS,
  DEFAULT_STYLE,
  RADIUS_MAX,
  RADIUS_MIN,
  STYLE_FONTS,
  TEXT_SCALE_MAX,
  TEXT_SCALE_MIN,
  brandPresetId,
} from "@/lib/playground-style";
import type { PlaygroundStyle } from "@/lib/playground-style";
import { openCommandMenu } from "@/lib/command-menu-event";
import { MAX_PADDING_PX, MAX_SIZE_PX, clampPx } from "@/lib/inspect-box";
import type { InspectSelection, SizePatch } from "./inspect-overlay";
import { scrolling } from "@/lib/recipes";
import { cn } from "@/lib/utils";
import { languageChoices } from "./preview-language";
import type { PreviewThemeMode } from "./preview-tools";

type PanelProps = {
  /** The component's display name, shown in the panel header. */
  name: string;
  /** Per-component prop controls; empty when the component has none yet. */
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
  /** The live usage snippet for the current values. */
  snippet: string;
  /** The universal token style applied to the demo stage. */
  style: PlaygroundStyle;
  onStylePatch: (patch: Partial<PlaygroundStyle>) => void;
  onResetStyle: () => void;
  /** The paste-ready token block for the current style. */
  themeSnippet: string;
  /** Whether the demo visibly responds to the radius and brand tokens. */
  responsive: { radius: boolean; brand: boolean };
  /** The inspect overlay's current element, for the Size tab. */
  selection: InspectSelection | null;
  onSizePatch: (patch: SizePatch) => void;
  onResetElement: () => void;
  /** Layout-tweak classes for the Usage tab, empty when there are none. */
  layoutTweaks: string;
  /** Clears every inspect override (used when inspect is off but tweaks live). */
  onResetOverrides: () => void;
  onResetAll: () => void;
  /** Opens the component picker from the header title; defaults to the shared open event. */
  onSwitchComponent?: () => void;
  /** Neighbouring catalog entries for the header prev/next buttons (sm and up). */
  previousComponent?: { name: string; onSelect: () => void };
  nextComponent?: { name: string; onSelect: () => void };
};

const themeChoices: Array<{ value: PreviewThemeMode; label: string }> = [
  { value: "system", label: "System" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
];

/** Plain strings as segmented options. */
const choices = <T extends string>(values: ReadonlyArray<T>) =>
  values.map((value) => ({ value, label: value }));

const TAB_KEY = "uilab:playground-tab";

/** The stored tab, read once after hydration (SSR renders the first tab). */
const neverSubscribe = () => () => {};
const readTabStored = () => {
  try {
    return window.localStorage.getItem(TAB_KEY);
  } catch {
    return null;
  }
};

// Snippets wrap inside the block instead of scrolling sideways: in the
// narrow panel a horizontal scrollbar is easy to miss, and a clipped
// line reads as broken. The copy buttons still hand over the exact text.
// p-3 with snug leading: full relaxed (1.625) pushes the longest Usage
// snippets (surface wraps several) past the fixed panel at short
// viewports, forcing the tab to scroll. The block padding keeps the air.
const codeBlock =
  "w-full rounded-xl bg-tint p-3 font-mono text-[0.6875rem] leading-snug whitespace-pre-wrap [overflow-wrap:anywhere] text-muted-foreground";

/** A tab's glyph; labels shrink to these alone when the panel is narrow. */
function tabIcon(tab: { id: string; kind: string }) {
  const className = "size-3.5 shrink-0";
  const props = { weight: "bold" as const, className, "aria-hidden": true };
  if (tab.kind === "theme") {
    return <Swatches {...props} />;
  }
  if (tab.kind === "preview") {
    return <Eye {...props} />;
  }
  if (tab.kind === "size") {
    return <Ruler {...props} />;
  }
  if (tab.kind === "usage") {
    return <Code {...props} />;
  }
  switch (tab.id) {
    case "content":
      return <TextT {...props} />;
    case "look":
      return <PaintBrush {...props} />;
    case "state":
      return <ToggleLeft {...props} />;
    case "component":
      return <SlidersHorizontal {...props} />;
    default:
      return <Shapes {...props} />;
  }
}

/**
 * The playground's controls, sitting directly on the stage canvas with no
 * card behind them: the component's prop controls grouped into tabs (one
 * per `group`, "Component" by default) next to the universal Preview, Theme
 * and Usage tabs (Preview first, so it stays the default tab for components
 * without prop groups, where the variant switch lives). The column has a
 * fixed height, so switching tabs never
 * resizes it; a tab that still overflows scrolls internally on the thin
 * themed scrollbar. Reset all lives in the header row opposite the
 * component name, so no footer strip steals height from the sheet body.
 */
export function PlaygroundPanel({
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
  snippet,
  style,
  onStylePatch,
  onResetStyle,
  themeSnippet,
  responsive,
  selection,
  onSizePatch,
  onResetElement,
  layoutTweaks,
  onResetOverrides,
  onResetAll,
  onSwitchComponent,
  previousComponent,
  nextComponent,
}: PanelProps) {
  const overrideCount = layoutTweaks
    ? layoutTweaks.split("\n").filter((line) => line.trim()).length
    : 0;
  const visible = visibleControls(controls, variant);
  const groups = controlTabs(visible);
  const tabs = [
    ...groups.map((group) => ({
      id: group.id,
      label: group.label,
      kind: "controls" as const,
      controls: group.controls,
    })),
    { id: PREVIEW_TAB_ID, label: "Preview", kind: "preview" as const },
    { id: THEME_TAB_ID, label: "Theme", kind: "theme" as const },
    { id: SIZE_TAB_ID, label: "Size", kind: "size" as const },
    { id: USAGE_TAB_ID, label: "Usage", kind: "usage" as const },
  ];

  // Server and first client render agree on the first tab; a stored choice
  // wins after hydration and survives component switches while it exists.
  const storedTab = useSyncExternalStore(neverSubscribe, readTabStored, () => null);
  const [tabOverride, setTabOverride] = useState<string | null>(null);
  const activeTab = resolveTabId(
    tabOverride ?? storedTab,
    tabs.map((tab) => tab.id),
  );
  const onTabChange = (next: string) => {
    try {
      window.localStorage.setItem(TAB_KEY, next);
    } catch {
      // Blocked storage keeps the preference for this session only.
    }
    setTabOverride(next);
  };

  return (
    <>
      <div className="pg-sheet-body pg-sheet-name flex shrink-0 items-center gap-1 px-4 pt-3 pb-1.5">
        <Tooltip content="Switch component">
          <Button
            variant="quiet"
            onClick={onSwitchComponent ?? openCommandMenu}
            aria-haspopup="dialog"
            aria-label="Switch component"
            className="h-7 min-w-0 flex-1 justify-start gap-1.5 px-1.5 text-[0.9375rem] font-medium text-foreground"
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
        <Button
          variant="raised"
          onClick={onResetAll}
          className="h-7 shrink-0 px-3 text-xs"
        >
          <ArrowCounterClockwise weight="bold" className="size-3.5" aria-hidden="true" />
          Reset all
        </Button>
      </div>
      <Tabs
        value={activeTab}
        defaultValue={tabs[0].id}
        onValueChange={onTabChange}
        variant="pills"
        className="min-h-0 flex-1 flex-col gap-1"
      >
        <TabList label="Playground controls" className="mx-3 shrink-0">
          {tabs.map((tab) => {
            const tabButton = (
              <Tab key={tab.id} value={tab.id} className="h-8 px-1.5 text-xs">
                {tabIcon(tab)}
                <span className="pg-tab-labelwrap">
                  <span className="pg-tab-label">{tab.label}</span>
                </span>
              </Tab>
            );
            // The active tab already shows its label; only inactive tabs
            // need the tooltip cue.
            return tab.id === activeTab ? (
              tabButton
            ) : (
              <Tooltip key={tab.id} content={tab.label}>
                {tabButton}
              </Tooltip>
            );
          })}
        </TabList>
        {/* All panels share one grid cell: inactive ones stay laid out but
            visibility-hidden, so the cell (and the panel) is exactly the
            tallest tab's height — switching tabs never resizes the panel,
            and short tabs do not stretch it. The max-height clamp from the
            preview shell turns that into internal scrolling when the
            viewport is too short for the tallest tab. */}
        <div className="pg-tabpanels pg-sheet-body grid min-h-0 flex-1">
          {tabs.map((tab, index) => (
            <TabPanel
              key={tab.id}
              value={tab.id}
              className={cn(scrolling.y, "min-h-0 px-4 py-4 [grid-area:1/1]")}
            >
              {tab.kind === "controls" && (
                <div className="flex flex-col gap-4">
                  {index === 0 && (
                    <VariantSetting
                      variants={variants}
                      variant={variant}
                      onVariantChange={onVariantChange}
                    />
                  )}
                  {tab.controls.map((control) => (
                    <ControlField
                      key={control.key}
                      control={control}
                      value={values[control.key]}
                      onChange={(value) => onControlChange(control.key, value)}
                    />
                  ))}
                </div>
              )}
              {tab.kind === "theme" && (
                <div className="flex flex-col gap-4">
                  {!responsive.radius && !responsive.brand && (
                    <p className="px-1 text-xs text-muted-foreground">
                      Radius and brand don&rsquo;t change anything here — all pills,
                      neutral palette.
                    </p>
                  )}
                  <div className="flex flex-col gap-2">
                    <p className="text-xs font-medium">Shape</p>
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
                      <p className="px-1 text-xs text-muted-foreground">
                        Buttons here are fully round — radius affects cards and panels.
                      </p>
                    )}
                  </div>
                  <div className="flex flex-col gap-2">
                    <p className="text-xs font-medium">Type</p>
                    <Setting label="Font">
                      <Segmented
                        label="Font"
                        options={STYLE_FONTS.map((font) => ({
                          value: font.value,
                          label: font.label,
                        }))}
                        value={style.font}
                        onValueChange={(next) => onStylePatch({ font: next })}
                        className="h-auto max-w-full flex-wrap rounded-[1.125rem] [&>button]:h-7"
                      />
                    </Setting>
                    <Slider
                      label="Text size"
                      value={style.textScale}
                      defaultValue={DEFAULT_STYLE.textScale}
                      min={TEXT_SCALE_MIN}
                      max={TEXT_SCALE_MAX}
                      step={5}
                      format={(value) => `${value}%`}
                      onValueChange={(value) => onStylePatch({ textScale: value })}
                    />
                  </div>
                  <div className="flex flex-col gap-2">
                    <p className="text-xs font-medium">Color</p>
                    <Setting label="Brand">
                      <Segmented
                        label="Brand"
                        options={BRAND_PRESETS.map((preset) => ({
                          value: preset.id,
                          label: preset.label,
                        }))}
                        value={brandPresetId(style) ?? ""}
                        onValueChange={(id) => {
                          const preset = BRAND_PRESETS.find((option) => option.id === id);
                          if (preset) {
                            onStylePatch({ hue: preset.hue });
                          }
                        }}
                        className="h-auto max-w-full flex-wrap rounded-[1.125rem] [&>button]:h-7"
                      />
                    </Setting>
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
                      <p className="px-1 text-xs text-muted-foreground">
                        Nothing here uses the brand color.
                      </p>
                    )}
                  </div>
                  <Button variant="raised" onClick={onResetStyle} className="self-start">
                    Reset style
                  </Button>
                </div>
              )}
              {tab.kind === "size" &&
                (selection ? (
                  <SizeFields
                    key={selection.pathKey}
                    selection={selection}
                    onPatch={onSizePatch}
                    onReset={onResetElement}
                  />
                ) : layoutTweaks ? (
                  // Inspect is off (or nothing is selected) but overrides
                  // stay applied: say so and offer the reset, instead of
                  // hinting at a hover that cannot select anything.
                  <div className="flex flex-col items-start gap-2">
                    <p className="px-1 text-xs text-muted-foreground">
                      {overrideCount} layout{" "}
                      {overrideCount === 1 ? "override is" : "overrides are"} still
                      applied while inspect is off.
                    </p>
                    <pre dir="ltr" className={codeBlock}>
                      {layoutTweaks}
                    </pre>
                    <Button
                      variant="raised"
                      onClick={onResetOverrides}
                      className="self-start"
                    >
                      Reset overrides
                    </Button>
                  </div>
                ) : (
                  <p className="px-1 text-xs text-muted-foreground">
                    Hover an element in the stage to select it — then drag its edges, or
                    type exact sizes here.
                  </p>
                ))}
              {tab.kind === "preview" && (
                <div className="flex flex-col gap-4">
                  {groups.length === 0 && (
                    <>
                      <VariantSetting
                        variants={variants}
                        variant={variant}
                        onVariantChange={onVariantChange}
                      />
                      <p className="px-1 text-[0.8125rem] text-muted-foreground">
                        {controls.length > 0
                          ? "No prop controls in this variant."
                          : "This component has no prop controls yet."}
                      </p>
                    </>
                  )}
                  <Setting label="Language">
                    <Segmented
                      label="Language"
                      options={languageChoices}
                      value={languageCode}
                      onValueChange={(next, { keyboard }) =>
                        onLanguageChange(next, keyboard)
                      }
                    />
                  </Setting>
                  <Setting label="Theme">
                    <Segmented
                      label="Theme"
                      options={themeChoices}
                      value={themeMode}
                      onValueChange={(next) => onThemeModeChange(next)}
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
              )}
              {tab.kind === "usage" && (
                <div className="flex flex-col gap-3">
                  <section className="flex flex-col gap-2">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-medium">Usage</p>
                      <CopyButton
                        label="Copy"
                        labels={{ copyValue: () => "Copy usage" }}
                        value={snippet}
                        className="h-7 px-2.5 text-xs"
                      />
                    </div>
                    <pre dir="ltr" className={codeBlock}>
                      {snippet}
                    </pre>
                  </section>
                  <section className="flex flex-col gap-2">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-medium">Theme tokens</p>
                      <CopyButton
                        label="Copy"
                        labels={{ copyValue: () => "Copy theme tokens" }}
                        value={themeSnippet}
                        className="h-7 px-2.5 text-xs"
                      />
                    </div>
                    <pre dir="ltr" className={codeBlock}>
                      {themeSnippet}
                    </pre>
                  </section>
                  {layoutTweaks && (
                    <section className="flex flex-col gap-2">
                      <p className="text-xs font-medium">Layout tweaks</p>
                      <pre dir="ltr" className={codeBlock}>
                        {layoutTweaks}
                      </pre>
                    </section>
                  )}
                </div>
              )}
            </TabPanel>
          ))}
        </div>
      </Tabs>
    </>
  );
}

type SizeDraftKey = "width" | "height" | "top" | "right" | "bottom" | "left";

/**
 * Numeric twin of the stage drag handles: exact width/height/padding for
 * the inspected element. Drafts stay local while typing; valid numbers
 * patch the override live, and unfocused drafts follow drags on the
 * stage. Remounted per element via key.
 */
function SizeFields({
  selection,
  onPatch,
  onReset,
}: {
  selection: InspectSelection;
  onPatch: (patch: SizePatch) => void;
  onReset: () => void;
}) {
  // Only the focused field has local raw text; every other field shows
  // the measured selection directly, so stage drags stay in step. Blur
  // drops the raw text and the field settles on the measured value.
  const [focused, setFocused] = useState<SizeDraftKey | null>(null);
  const [raw, setRaw] = useState("");
  const commit = (value: string, patchKey: keyof SizePatch) => {
    setRaw(value);
    const parsed = Number.parseInt(value, 10);
    if (Number.isFinite(parsed) && parsed >= 0) {
      const max =
        patchKey === "width" || patchKey === "height" ? MAX_SIZE_PX : MAX_PADDING_PX;
      onPatch({ [patchKey]: clampPx(parsed, max) });
    }
  };
  const field = (
    label: string,
    key: SizeDraftKey,
    patchKey: keyof SizePatch,
    measured: number,
  ) => (
    <TextField
      label={label}
      inputMode="numeric"
      value={focused === key ? raw : String(measured)}
      onChange={(event) => commit(event.target.value, patchKey)}
      onFocus={() => {
        setFocused(key);
        setRaw(String(measured));
      }}
      onBlur={() => setFocused(null)}
    />
  );
  return (
    <div className="flex flex-col gap-4">
      <p className="truncate px-1 font-mono text-xs text-muted-foreground">
        {selection.label}
      </p>
      {field("Width", "width", "width", selection.width)}
      {field("Height", "height", "height", selection.height)}
      <p className="px-1 text-xs font-medium">Padding</p>
      <div className="grid grid-cols-2 gap-2">
        {field("Top", "top", "paddingTop", selection.padding.top)}
        {field("Right", "right", "paddingRight", selection.padding.right)}
        {field("Bottom", "bottom", "paddingBottom", selection.padding.bottom)}
        {field("Left", "left", "paddingLeft", selection.padding.left)}
      </div>
      <Button variant="raised" onClick={onReset} className="self-start">
        Reset element
      </Button>
    </div>
  );
}

function VariantSetting({
  variants,
  variant,
  onVariantChange,
}: {
  variants: ReadonlyArray<string>;
  variant: string;
  onVariantChange: (next: string, keyboard: boolean) => void;
}) {
  if (variants.length <= 1) {
    return null;
  }
  return (
    <Setting label="Variant">
      <Segmented
        label="Variant"
        options={choices(variants)}
        value={variant}
        onValueChange={(next, { keyboard }) => onVariantChange(next, keyboard)}
        className="h-auto max-w-full flex-wrap rounded-[1.125rem] [&>button]:h-7"
      />
    </Setting>
  );
}

function Setting({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-1.5">
      <span aria-hidden="true" className="px-1 text-xs text-muted-foreground">
        {label}
      </span>
      {children}
    </div>
  );
}

function ControlField({
  control,
  value,
  onChange,
}: {
  control: Control;
  value: string | number | boolean | undefined;
  onChange: (value: string | number | boolean) => void;
}) {
  switch (control.type) {
    case "boolean":
      return (
        <Switch
          label={control.label}
          description={control.description}
          checked={typeof value === "boolean" ? value : control.default}
          onCheckedChange={onChange}
        />
      );
    case "text":
      return control.multiline ? (
        <TextArea
          label={control.label}
          description={control.description}
          value={typeof value === "string" ? value : control.default}
          rows={3}
          onChange={(event) => onChange(event.target.value)}
        />
      ) : (
        <TextField
          label={control.label}
          description={control.description}
          value={typeof value === "string" ? value : control.default}
          onChange={(event) => onChange(event.target.value)}
        />
      );
    case "number":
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
            <p className="px-1 text-xs text-muted-foreground">{control.description}</p>
          )}
        </div>
      );
    case "segmented": {
      if (control.options.length > 4) {
        return (
          <Select
            label={control.label}
            description={control.description}
            options={control.options.map((option) => ({
              value: option,
              label: capitalise(option),
            }))}
            value={typeof value === "string" ? value : control.default}
            onValueChange={onChange}
          />
        );
      }
      return (
        <Setting label={control.label}>
          <Segmented
            label={control.label}
            options={control.options.map((option) => ({
              value: option,
              label: capitalise(option),
            }))}
            value={typeof value === "string" ? value : control.default}
            onValueChange={onChange}
            className="h-auto max-w-full flex-wrap rounded-[1.125rem] [&>button]:h-7"
          />
          {control.description && (
            <p className="px-1 text-xs text-muted-foreground">{control.description}</p>
          )}
        </Setting>
      );
    }
    case "select":
      return (
        <Select
          label={control.label}
          description={control.description}
          options={control.options.map((option) => ({
            value: option,
            label: capitalise(option),
          }))}
          value={typeof value === "string" ? value : control.default}
          onValueChange={onChange}
        />
      );
  }
}
