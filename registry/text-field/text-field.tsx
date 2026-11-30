// uilab (https://uilab.tmih06.com) · MIT License
// Copyright (c) 2026 TUFFUI contributors
// Copyright (c) 2026 tmih06
"use client";

import { useLabels } from "@/components/ui/i18n";
import { MagnifyingGlass, X } from "@phosphor-icons/react";
import { IconButton } from "@/components/ui/action-button";
import { Field, fieldClasses } from "@/components/ui/field";
import type { FieldProps } from "@/components/ui/field";
import { cn } from "@/lib/utils";

export type TextFieldProps = FieldProps &
  Omit<React.ComponentProps<"input">, "className">;

export function TextField({
  label,
  description,
  error,
  className,
  ...props
}: TextFieldProps) {
  return (
    <Field label={label} description={description} error={error} className={className}>
      {(ids) => <input {...ids} {...props} className={fieldClasses()} />}
    </Field>
  );
}

export type SearchFieldLabels = {
  /** Screen-reader name of the clear button. */
  clear: string;
};

const defaultSearchLabels: SearchFieldLabels = { clear: "Clear search" };

export type SearchFieldProps = Omit<TextFieldProps, "type"> & {
  /** Shows a clear button while there is text. */
  onClear?: () => void;
  /** UI strings, for translating. */
  labels?: Partial<SearchFieldLabels>;
};

export function SearchField({
  label,
  description,
  error,
  className,
  onClear,
  value,
  placeholder = "Search",
  labels: labelOverrides,
  ...props
}: SearchFieldProps) {
  const labels = useLabels("text-field.search", defaultSearchLabels, labelOverrides);
  return (
    <Field label={label} description={description} error={error} className={className}>
      {(ids) => (
        <div className="relative">
          <MagnifyingGlass
            weight="fill"
            aria-hidden="true"
            className="pointer-events-none absolute start-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground"
          />
          <input
            {...ids}
            type="search"
            value={value}
            placeholder={placeholder}
            aria-label={label ? undefined : placeholder}
            {...props}
            className={cn(
              fieldClasses(),
              "ps-8 pe-9 [&::-webkit-search-cancel-button]:hidden",
            )}
          />
          {onClear && value !== undefined && value !== "" && (
            <IconButton
              size="xs"
              icon={X}
              iconWeight="bold"
              label={labels.clear}
              onClick={onClear}
              className="absolute end-1.5 top-1/2 -translate-y-1/2"
            />
          )}
        </div>
      )}
    </Field>
  );
}

export type TextAreaProps = FieldProps &
  Omit<React.ComponentProps<"textarea">, "className">;

export function TextArea({
  label,
  description,
  error,
  className,
  rows = 3,
  ...props
}: TextAreaProps) {
  return (
    <Field label={label} description={description} error={error} className={className}>
      {(ids) => (
        <textarea
          {...ids}
          rows={rows}
          {...props}
          className={cn(fieldClasses({ multiline: true }), "resize-none")}
        />
      )}
    </Field>
  );
}
