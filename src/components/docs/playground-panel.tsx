"use client";

import { ArrowCounterClockwise } from "@phosphor-icons/react";
import { useState, useSyncExternalStore } from "react";
import { Button, CopyButton } from "@/components/ui/action-button";
import { Switch } from "@/components/ui/choice-controls";
import { Slider } from "@/components/ui/range-slider";
import { Segmented } from "@/components/ui/segmented-control";
import { Select } from "@/components/ui/select-field";
import { Tab, TabList, TabPanel, Tabs } from "@/components/ui/tab-panels";
import { TextArea, TextField } from "@/components/ui/text-field";
import {
  PREVIEW_TAB_ID,
  USAGE_TAB_ID,
  capitalise,
  controlTabs,
  resolveTabId,
  visibleControls,
} from "@/lib/playground";
import type { Control, PlaygroundValues } from "@/lib/playground";
import { scrolling } from "@/lib/recipes";
import { cn } from "@/lib/utils";
import { languageChoices } from "./preview-language";
import type { PreviewThemeMode } from "./preview-tools";

export type StageBackground = "dots" | "plain";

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
  onResetAll: () => void;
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

/**
 * The playground's controls, sitting directly on the stage canvas with no
 * card behind them: the component's prop controls grouped into tabs (one
 * per `group`, "Component" by default) next to the universal Preview and
 * Usage tabs. The column has a fixed height, so switching tabs never
 * resizes it; a tab that still overflows scrolls internally on the thin
 * themed scrollbar. Reset all stays pinned in the footer.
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
  onResetAll,
}: PanelProps) {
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
      <div className="shrink-0 px-4 pt-4 pb-2">
        <p className="text-[0.9375rem] font-medium">{name}</p>
      </div>
      <Tabs
        value={activeTab}
        defaultValue={tabs[0].id}
        onValueChange={onTabChange}
        variant="pills"
        className="min-h-0 flex-1 flex-col gap-2"
      >
        <TabList label="Playground controls" className="mx-4 shrink-0">
          {tabs.map((tab) => (
            <Tab key={tab.id} value={tab.id} className="h-7 px-2 text-xs">
              {tab.label}
            </Tab>
          ))}
        </TabList>
        {/* All panels share one grid cell: inactive ones stay laid out but
            visibility-hidden, so the cell (and the panel) is exactly the
            tallest tab's height — switching tabs never resizes the panel,
            and short tabs do not stretch it. The max-height clamp from the
            preview shell turns that into internal scrolling when the
            viewport is too short for the tallest tab. */}
        <div className="pg-tabpanels grid min-h-0 flex-1">
          {tabs.map((tab, index) => (
            <TabPanel
              key={tab.id}
              value={tab.id}
              className={cn(scrolling.y, "min-h-0 px-4 py-4 [grid-area:1/1]")}
            >
              {tab.kind === "controls" && (
                <div className="flex flex-col gap-3">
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
              {tab.kind === "preview" && (
                <div className="flex flex-col gap-3">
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
                <div className="flex flex-col items-start gap-3">
                  <pre
                    dir="ltr"
                    className={cn(
                      scrolling.x,
                      "w-full rounded-xl bg-tint px-3 py-2.5 font-mono text-[0.6875rem] leading-relaxed text-muted-foreground",
                    )}
                  >
                    {snippet}
                  </pre>
                  <CopyButton
                    label="Copy usage"
                    labels={{ copyValue: (label) => label }}
                    value={snippet}
                  />
                </div>
              )}
            </TabPanel>
          ))}
        </div>
      </Tabs>
      <div className="flex shrink-0 items-center gap-2 px-4 pt-2 pb-4">
        <Button variant="raised" onClick={onResetAll}>
          <ArrowCounterClockwise weight="bold" className="size-3.5" aria-hidden="true" />
          Reset all
        </Button>
      </div>
    </>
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
