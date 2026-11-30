// uilab (https://uilab.tmih06.com) · MIT License
// Copyright (c) 2026 TUFFUI contributors
// Copyright (c) 2026 tmih06
"use client";

import { useLabels } from "@/components/ui/i18n";
import { CaretDown, Check } from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import {
  Combobox as UiCombobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxItemIcon,
  ComboboxItemIndicator,
  ComboboxItemText,
  ComboboxList,
} from "@ui-sdk/react/combobox";
import {
  Select as UiSelect,
  SelectContent,
  SelectGroup,
  SelectGroupLabel,
  SelectItem,
  SelectItemIcon,
  SelectItemIndicator,
  SelectItemText,
  SelectTrigger,
  SelectValue,
} from "@ui-sdk/react/select";
import { useId, useState } from "react";
import { cn } from "@/lib/utils";
import { Spinner } from "@/components/ui/loader";

export type SelectOption = {
  value: string;
  label: string;
  icon?: Icon;
  description?: string;
  disabled?: boolean;
};

export type SelectGroup = { label?: string; options: Array<SelectOption> };

type FieldProps = {
  label?: React.ReactNode;
  description?: React.ReactNode;
  /** Error text; marks the control invalid and is announced with it. */
  error?: React.ReactNode;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
};

const control =
  "flex h-9 w-full items-center gap-2 rounded-full bg-foreground/[0.06] px-3.5 text-start text-sm text-foreground outline-none transition-[background-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover:bg-foreground/[0.08] focus-visible:bg-foreground/[0.1] disabled:opacity-40 aria-invalid:bg-negative/10 data-placeholder:text-muted-foreground";
const surface =
  "z-50 origin-(--transform-origin) rounded-2xl bg-surface-inset p-1 text-foreground shadow-[0_12px_32px_-12px_rgb(0_0_0/0.28)] outline-none transition-[opacity,scale] duration-[160ms] ease-[cubic-bezier(0.23,1,0.32,1)] data-ending-style:scale-[0.98] data-ending-style:opacity-0 data-ending-style:duration-100 data-starting-style:scale-[0.97] data-starting-style:opacity-0 data-instant:transition-none motion-reduce:scale-100 motion-reduce:transition-none dark:bg-surface-raised dark:shadow-[0_16px_40px_-12px_rgb(0_0_0/0.7)]";
const row =
  "relative flex cursor-default items-center gap-2.5 rounded-xl py-1.5 ps-2.5 pe-8 text-[0.8125rem] outline-none select-none data-disabled:opacity-40 data-highlighted:bg-foreground/[0.07] data-selected:bg-foreground/[0.07]";

function Field({
  label,
  description,
  error,
  className,
  children,
}: Pick<FieldProps, "label" | "description" | "error" | "className"> & {
  children: (ids: {
    id: string;
    "aria-describedby"?: string;
    "aria-invalid"?: "true";
  }) => React.ReactNode;
}) {
  const id = useId();
  const descriptionId = description ? `${id}-description` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      {label && (
        <label htmlFor={id} className="px-1 text-[0.8125rem] font-medium">
          {label}
        </label>
      )}
      {children({
        id,
        "aria-describedby":
          [descriptionId, errorId].filter(Boolean).join(" ") || undefined,
        "aria-invalid": error ? "true" : undefined,
      })}
      {description && !error && (
        <p id={descriptionId} className="px-1 text-xs text-muted-foreground">
          {description}
        </p>
      )}
      {error && (
        <p id={errorId} className="px-1 text-xs text-negative">
          {error}
        </p>
      )}
    </div>
  );
}

function useInstant() {
  const [instant, setInstant] = useState(false);
  return { instant, setInstant };
}

export type SelectProps = FieldProps & {
  /** Flat options, or groups with labels. */
  options: Array<SelectOption> | Array<SelectGroup>;
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  name?: string;
  required?: boolean;
};

const isGrouped = (
  options: Array<SelectOption> | Array<SelectGroup>,
): options is Array<SelectGroup> => options.length > 0 && "options" in options[0];

/** Pick one option from a list. Type to jump to an option. */
export function Select({
  options,
  value,
  defaultValue,
  onValueChange,
  placeholder = "Select…",
  name,
  required,
  disabled,
  label,
  description,
  error,
  className,
}: SelectProps) {
  const groups = isGrouped(options) ? options : [{ options }];
  const { instant, setInstant } = useInstant();

  return (
    <Field label={label} description={description} error={error} className={className}>
      {(ids) => (
        <UiSelect
          value={value}
          defaultValue={defaultValue}
          onValueChange={(next) => next !== null && onValueChange?.(next)}
          onOpenChange={(_, details) => setInstant(details.source === "keyboard")}
          name={name}
          required={required}
          disabled={disabled}
        >
          <SelectTrigger {...ids} className={control}>
            <span className="min-w-0 flex-1 truncate">
              <SelectValue placeholder={placeholder} />
            </span>
            <CaretDown
              weight="bold"
              className="size-3.5 text-muted-foreground"
              aria-hidden="true"
            />
          </SelectTrigger>
          <SelectContent
            sideOffset={6}
            collisionPadding={12}
            data-instant={instant || undefined}
            className={cn(surface, "w-(--anchor-width) min-w-48")}
          >
            <div className="max-h-72 overflow-y-auto">
              {groups.map((group, g) => (
                <SelectGroup key={group.label ?? g} className={cn(g > 0 && "mt-1 pt-1")}>
                  {group.label && (
                    <SelectGroupLabel className="px-2.5 pt-1 pb-0.5 text-[0.6875rem] font-medium text-muted-foreground">
                      {group.label}
                    </SelectGroupLabel>
                  )}
                  {group.options.map((option) => (
                    <SelectItem
                      key={option.value}
                      value={option.value}
                      label={option.label}
                      disabled={option.disabled}
                      className={row}
                    >
                      {option.icon && (
                        <SelectItemIcon>
                          <option.icon
                            weight="fill"
                            className="size-4 shrink-0 text-muted-foreground"
                            aria-hidden="true"
                          />
                        </SelectItemIcon>
                      )}
                      <span className="min-w-0 flex-1">
                        <SelectItemText>{option.label}</SelectItemText>
                        {option.description && (
                          <span className="block truncate text-xs text-muted-foreground">
                            {option.description}
                          </span>
                        )}
                      </span>
                      <SelectItemIndicator className="absolute end-2.5">
                        <Check
                          weight="bold"
                          className="size-3.5 text-brand"
                          aria-hidden="true"
                        />
                      </SelectItemIndicator>
                    </SelectItem>
                  ))}
                </SelectGroup>
              ))}
            </div>
          </SelectContent>
        </UiSelect>
      )}
    </Field>
  );
}

export type ComboboxProps = FieldProps & {
  options: Array<SelectOption>;
  value?: string | null;
  onValueChange?: (value: string | null) => void;
  /**
   * Called as the user types. Pass it to filter on your side (e.g. a server
   * search) — then `options` are shown as given. Without it, options are
   * filtered by label.
   */
  onQueryChange?: (query: string) => void;
  loading?: boolean;
  emptyText?: string;
  /** UI strings, for translating the loading state. */
  labels?: Partial<ComboboxLabels>;
};

export type ComboboxLabels = {
  /** Screen-reader name of the spinner. */
  searching: string;
  /** Shown in the list while results load. */
  searchingList: string;
};

const defaultComboboxLabels: ComboboxLabels = {
  searching: "Searching",
  searchingList: "Searching…",
};

/** Type to search a list and pick one option. */
export function Combobox({
  options,
  value,
  onValueChange,
  onQueryChange,
  loading = false,
  emptyText = "No matches",
  placeholder = "Search…",
  disabled,
  label,
  description,
  error,
  labels: labelOverrides,
  className,
}: ComboboxProps) {
  const labels = useLabels(
    "select-field.combobox",
    defaultComboboxLabels,
    labelOverrides,
  );
  const { instant, setInstant } = useInstant();

  return (
    <Field label={label} description={description} error={error} className={className}>
      {(ids) => (
        <UiCombobox
          value={value}
          onValueChange={(next) => onValueChange?.(next)}
          onQueryChange={onQueryChange}
          onOpenChange={(_, details) => setInstant(details.source === "keyboard")}
          filter={onQueryChange ? false : "contains"}
          disabled={disabled}
        >
          <div className="relative">
            <ComboboxInput
              {...ids}
              disabled={disabled}
              placeholder={placeholder}
              className={cn(control, "pe-9 placeholder:text-muted-foreground")}
            />
            {loading ? (
              <Spinner
                size="sm"
                label={labels.searching}
                className="absolute end-3.5 top-1/2 -translate-y-1/2"
              />
            ) : (
              <CaretDown
                weight="bold"
                aria-hidden="true"
                className="pointer-events-none absolute end-3.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground"
              />
            )}
          </div>
          <ComboboxContent
            sideOffset={6}
            collisionPadding={12}
            data-instant={instant || undefined}
            className={cn(surface, "w-(--anchor-width) min-w-48")}
          >
            <ComboboxEmpty className="px-2.5 py-2 text-[0.8125rem] text-muted-foreground">
              {loading ? labels.searchingList : emptyText}
            </ComboboxEmpty>
            <ComboboxList className="max-h-72 overflow-y-auto">
              {options.map((option) => (
                <ComboboxItem
                  key={option.value}
                  value={option.value}
                  label={option.label}
                  disabled={option.disabled}
                  className={row}
                >
                  {option.icon && (
                    <ComboboxItemIcon>
                      <option.icon
                        weight="fill"
                        className="size-4 shrink-0 text-muted-foreground"
                        aria-hidden="true"
                      />
                    </ComboboxItemIcon>
                  )}
                  <span className="min-w-0 flex-1">
                    <ComboboxItemText>{option.label}</ComboboxItemText>
                    {option.description && (
                      <span className="block truncate text-xs text-muted-foreground">
                        {option.description}
                      </span>
                    )}
                  </span>
                  <ComboboxItemIndicator className="absolute end-2.5">
                    <Check
                      weight="bold"
                      className="size-3.5 text-brand"
                      aria-hidden="true"
                    />
                  </ComboboxItemIndicator>
                </ComboboxItem>
              ))}
            </ComboboxList>
          </ComboboxContent>
        </UiCombobox>
      )}
    </Field>
  );
}
