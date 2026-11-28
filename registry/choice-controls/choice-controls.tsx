// uilab (https://uilab.tmih06.com) · MIT License
// Copyright (c) 2026 TUFFUI contributors
// Copyright (c) 2026 tmih06
"use client";

import { Check, Minus } from "@phosphor-icons/react";
import { Checkbox as UiCheckbox, CheckboxIndicator } from "@ui-sdk/react/checkbox";
import {
  Radio as UiRadio,
  RadioGroup as UiRadioGroup,
  RadioIndicator,
} from "@ui-sdk/react/radio";
import { Switch as UiSwitch, SwitchThumb } from "@ui-sdk/react/switch";
import { useState } from "react";
import { cn } from "@/lib/utils";

// Controls sit slightly recessed: a soft inner shadow on the track, the box and the dot.
const inset =
  "shadow-[inset_0_1px_2px_rgb(0_0_0/0.14)] dark:shadow-[inset_0_1px_2px_rgb(0_0_0/0.5)]";
const ease = "ease-[cubic-bezier(0.23,1,0.32,1)]";

type Labelled = {
  /** Visible label next to the control; clicking it toggles the control. */
  label?: React.ReactNode;
  description?: React.ReactNode;
  className?: string;
};

function Field({
  label,
  description,
  className,
  children,
}: Labelled & { children: React.ReactNode }) {
  if (!label) {
    return <>{children}</>;
  }
  return (
    <label className={cn("flex cursor-pointer items-start gap-3 select-none", className)}>
      <span className="flex min-h-5 items-center">{children}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm">{label}</span>
        {description && (
          <span className="block text-[0.8125rem] text-muted-foreground">
            {description}
          </span>
        )}
      </span>
    </label>
  );
}

export type SwitchProps = Labelled &
  Omit<React.ComponentProps<"button">, "onChange" | "value" | "defaultChecked"> & {
    checked?: boolean;
    defaultChecked?: boolean;
    onCheckedChange?: (checked: boolean) => void;
  };

/** Switch with I / O glyphs so the state never relies on color alone. */
export function Switch({
  checked,
  defaultChecked = false,
  onCheckedChange,
  label,
  description,
  className,
  disabled,
  ...props
}: SwitchProps) {
  // Keyboard toggles skip the slide; pointer toggles get it.
  const [instant, setInstant] = useState(false);

  const control = (
    <UiSwitch
      checked={checked}
      defaultChecked={checked === undefined ? defaultChecked : undefined}
      disabled={disabled}
      onCheckedChange={(next, details) => {
        setInstant(details.source === "keyboard");
        onCheckedChange?.(next);
      }}
      data-instant={instant || undefined}
      className={cn(
        // Mirrored under dir="rtl": on slides the thumb toward the start edge.
        "group relative h-7 w-12 shrink-0 rounded-full transition-colors duration-200 disabled:opacity-40 data-instant:transition-none rtl:-scale-x-100",
        ease,
        inset,
        "bg-foreground/[0.12] data-checked:bg-[#34c759] dark:data-checked:bg-[#30d158]",
        !label && className,
      )}
      {...props}
    >
      <span
        aria-hidden="true"
        className="absolute top-1/2 left-[11px] h-2.5 w-[2px] -translate-y-1/2 rounded-full bg-white/80 opacity-0 transition-opacity duration-150 group-data-checked:opacity-100"
      />
      <svg
        aria-hidden="true"
        viewBox="0 0 10 10"
        className="absolute top-1/2 right-[8px] size-2.5 -translate-y-1/2 text-foreground/40 transition-opacity duration-150 group-data-checked:opacity-0"
      >
        <circle
          cx="5"
          cy="5"
          r="3.75"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
        />
      </svg>
      <SwitchThumb
        aria-hidden="true"
        className={cn(
          "absolute top-0.5 left-0.5 h-6 w-6 rounded-full bg-[linear-gradient(180deg,#ffffff,#e2e2e2)] shadow-[0_2px_3px_rgba(0,0,0,0.18)] transition-[translate,width] duration-250 group-enabled:group-active:w-7 group-data-instant:transition-none data-checked:translate-x-5 group-enabled:group-active:data-checked:translate-x-4 motion-reduce:transition-none dark:bg-[linear-gradient(180deg,#a8a8a8,#7a7a7a)] dark:data-checked:bg-[linear-gradient(180deg,#ffffff,#e2e2e2)]",
          ease,
        )}
      />
    </UiSwitch>
  );

  return (
    <Field label={label} description={description} className={className}>
      {control}
    </Field>
  );
}

export type CheckboxProps = Labelled &
  Omit<React.ComponentProps<"button">, "onChange" | "value" | "defaultChecked"> & {
    checked?: boolean | "mixed";
    defaultChecked?: boolean | "mixed";
    onCheckedChange?: (checked: boolean) => void;
  };

const toUiChecked = (state: boolean | "mixed") =>
  state === "mixed" ? "indeterminate" : state;

/** Borderless checkbox: a tinted square that fills with a bold check. */
export function Checkbox({
  checked,
  defaultChecked = false,
  onCheckedChange,
  label,
  description,
  className,
  disabled,
  ...props
}: CheckboxProps) {
  return (
    <Field label={label} description={description} className={className}>
      <UiCheckbox
        checked={checked === undefined ? undefined : toUiChecked(checked)}
        defaultChecked={checked === undefined ? toUiChecked(defaultChecked) : undefined}
        disabled={disabled}
        onCheckedChange={(next) => onCheckedChange?.(next === true)}
        className={cn(
          "flex size-5 shrink-0 items-center justify-center rounded-[6px] transition-[background-color,scale] duration-150 active:scale-[0.92] disabled:opacity-40",
          ease,
          inset,
          "bg-foreground/[0.12] hover:bg-foreground/[0.18] data-checked:bg-brand data-checked:text-white data-indeterminate:bg-brand data-indeterminate:text-white",
          !label && className,
        )}
        {...props}
      >
        <CheckboxIndicator keepMounted className="flex items-center justify-center">
          {(state) =>
            state.indeterminate ? (
              <Minus weight="bold" className="size-3" aria-hidden="true" />
            ) : state.checked ? (
              <Check weight="bold" className="size-3" aria-hidden="true" />
            ) : null
          }
        </CheckboxIndicator>
      </UiCheckbox>
    </Field>
  );
}

export type RadioGroupProps = Omit<
  React.ComponentProps<"div">,
  "onChange" | "defaultValue"
> & {
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  /** Accessible name for the group. */
  label: string;
};

/** Radio group with roving focus: arrow keys move and select, like native radios. */
export function RadioGroup({
  value,
  defaultValue,
  onValueChange,
  label,
  className,
  children,
  ...props
}: RadioGroupProps) {
  return (
    <UiRadioGroup
      value={value}
      defaultValue={defaultValue}
      onValueChange={(next) => next !== null && onValueChange?.(next)}
      aria-label={label}
      className={cn("flex flex-col gap-2.5", className)}
      {...props}
    >
      {children}
    </UiRadioGroup>
  );
}

export type RadioProps = Labelled &
  Omit<React.ComponentProps<"button">, "value"> & { value: string };

export function Radio({
  value,
  label,
  description,
  className,
  disabled,
  ...props
}: RadioProps) {
  return (
    <Field label={label} description={description} className={className}>
      <UiRadio
        value={value}
        disabled={disabled}
        className={cn(
          "flex size-5 shrink-0 items-center justify-center rounded-full transition-[background-color,scale] duration-150 active:scale-[0.92] disabled:opacity-40",
          ease,
          inset,
          "bg-foreground/[0.12] hover:bg-foreground/[0.18] data-checked:bg-brand",
          !label && className,
        )}
        {...props}
      >
        <RadioIndicator
          keepMounted
          aria-hidden="true"
          className={cn(
            "size-2 scale-50 rounded-full bg-white opacity-0 transition-[scale,opacity] duration-150 data-checked:scale-100 data-checked:opacity-100",
            ease,
          )}
        />
      </UiRadio>
    </Field>
  );
}
