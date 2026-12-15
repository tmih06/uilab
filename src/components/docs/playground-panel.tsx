"use client";

import { ArrowCounterClockwise } from "@phosphor-icons/react";
import { Button, CopyButton } from "@/components/ui/action-button";
import { Switch } from "@/components/ui/choice-controls";
import { Slider } from "@/components/ui/range-slider";
import { Segmented } from "@/components/ui/segmented-control";
import { Select } from "@/components/ui/select-field";
import { TextArea, TextField } from "@/components/ui/text-field";
import { scrolling } from "@/lib/recipes";
import type { Control, PlaygroundValues } from "@/lib/playground";
import { capitalise, visibleControls } from "@/lib/playground";
import { cn } from "@/lib/utils";
import { languageChoices } from "./preview-language";
import type { PreviewThemeMode } from "./preview-tools";

export type StageBackground = "dots" | "plain";

type PanelProps = {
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
  stageBackground: StageBackground;
  onStageBackgroundChange: (background: StageBackground) => void;
  stageWidth: number;
  onStageWidthChange: (width: number) => void;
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

const backgroundChoices = choices(["dots", "plain"] as const).map((choice) => ({
  ...choice,
  label: capitalise(choice.label),
}));

/**
 * The playground's right-hand panel: the component's own prop controls, the
 * universal preview controls, a live usage snippet and the footer actions.
 * Every control is a registry primitive.
 */
export function PlaygroundPanel({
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
  stageBackground,
  onStageBackgroundChange,
  stageWidth,
  onStageWidthChange,
  snippet,
  onResetAll,
}: PanelProps) {
  const visible = visibleControls(controls, variant);
  const groups = groupControls(visible);

  return (
    <>
      <div
        className={cn(
          scrolling.y,
          "flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-4 py-4",
        )}
      >
        <ControlSection title="Component">
          {variants.length > 1 && (
            <Setting label="Variant">
              <Segmented
                label="Variant"
                options={choices(variants)}
                value={variant}
                onValueChange={(next, { keyboard }) => onVariantChange(next, keyboard)}
                className="h-auto max-w-full flex-wrap rounded-[1.125rem] [&>button]:h-7"
              />
            </Setting>
          )}
          {groups.map((group) => (
            <div key={group.name} className="flex flex-col gap-3">
              {groups.length > 1 && (
                <h4 className="text-xs font-medium text-muted-foreground">
                  {group.name}
                </h4>
              )}
              {group.controls.map((control) => (
                <ControlField
                  key={control.key}
                  control={control}
                  value={values[control.key]}
                  onChange={(value) => onControlChange(control.key, value)}
                />
              ))}
            </div>
          ))}
          {visible.length === 0 && (
            <p className="text-[0.8125rem] text-muted-foreground">
              {controls.length > 0
                ? "No prop controls in this variant — the preview controls below still apply."
                : "This component has no playground controls yet — the preview controls below still apply."}
            </p>
          )}
        </ControlSection>

        <ControlSection title="Preview">
          <Setting label="Language">
            <Segmented
              label="Language"
              options={languageChoices}
              value={languageCode}
              onValueChange={(next, { keyboard }) => onLanguageChange(next, keyboard)}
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
          <Setting label="Stage background">
            <Segmented
              label="Stage background"
              options={backgroundChoices}
              value={stageBackground}
              onValueChange={(next) => onStageBackgroundChange(next)}
            />
          </Setting>
          <div className="hidden flex-col gap-1 lg:flex">
            <Slider
              label="Stage width"
              value={stageWidth}
              defaultValue={100}
              min={35}
              max={100}
              step={5}
              format={(value) => `${value}%`}
              onValueChange={onStageWidthChange}
            />
            <p className="px-1 text-xs text-muted-foreground">
              Drag the stage edge, or slide, to test container responsiveness.
            </p>
          </div>
        </ControlSection>

        <ControlSection title="Usage">
          <pre
            dir="ltr"
            className="overflow-x-auto rounded-xl bg-tint px-3 py-2.5 font-mono text-[0.6875rem] leading-relaxed text-muted-foreground"
          >
            {snippet}
          </pre>
        </ControlSection>
      </div>
      <div className="flex shrink-0 items-center gap-2 px-4 pt-2 pb-4">
        <Button variant="raised" onClick={onResetAll}>
          <ArrowCounterClockwise weight="bold" className="size-3.5" aria-hidden="true" />
          Reset all
        </Button>
        <CopyButton
          label="Copy usage"
          labels={{ copyValue: (label) => label }}
          value={snippet}
        />
      </div>
    </>
  );
}

function groupControls(controls: ReadonlyArray<Control>) {
  const groups: Array<{ name: string; controls: Array<Control> }> = [];
  for (const control of controls) {
    const name = control.group ?? "Props";
    const group = groups.find((candidate) => candidate.name === name);
    if (group) {
      group.controls.push(control);
    } else {
      groups.push({ name, controls: [control] });
    }
  }
  return groups;
}

function ControlSection({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section aria-label={title} className="flex flex-col gap-3">
      <h3 className="px-1 text-xs font-medium text-muted-foreground">{title}</h3>
      {children}
    </section>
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
