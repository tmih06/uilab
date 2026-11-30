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
import { useState } from "react";
import { Field, fieldClasses } from "@/components/ui/field";
import type { FieldProps } from "@/components/ui/field";
import { listRowClasses } from "@/components/ui/list-row";
import { popup, scrolling } from "@/lib/recipes";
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

type SelectFieldProps = FieldProps & {
  placeholder?: string;
  disabled?: boolean;
};

const control = cn(
  fieldClasses(),
  "flex items-center gap-2 data-placeholder:text-muted-foreground",
);
const list = cn(popup, "w-(--anchor-width) min-w-48");
const row = cn(listRowClasses({ item: true }), "pe-8");

function useInstant() {
  const [instant, setInstant] = useState(false);
  return { instant, setInstant };
}

export type SelectProps = SelectFieldProps & {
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
            className={list}
          >
            <div className={cn(scrolling.y, "max-h-72")}>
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

export type ComboboxProps = SelectFieldProps & {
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
              className={cn(control, "pe-9")}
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
            className={list}
          >
            <ComboboxEmpty className="px-2.5 py-2 text-[0.8125rem] text-muted-foreground empty:py-0">
              {loading ? labels.searchingList : emptyText}
            </ComboboxEmpty>
            <ComboboxList className={cn(scrolling.y, "max-h-72")}>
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
