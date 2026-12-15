"use client";

import { CalendarBlank, CaretDown, Gear, MagnifyingGlass } from "@phosphor-icons/react";
import type { DemoLocale } from "@/components/docs/demo";
import { Button } from "@/components/ui/action-button";
import { ListRow } from "@/components/ui/list-row";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Panel, Shell, ShellHeader } from "@/components/ui/surface";
import { TextField } from "@/components/ui/text-field";
import type { PlaygroundValues } from "@/lib/playground";
import { pgBoolean, pgText } from "@/lib/playground";
import { Field, fieldClasses, FieldTrigger } from "./field";

const copy: Record<
  DemoLocale,
  {
    name: string;
    hint: string;
    date: string;
    pickDate: string;
    key: string;
    keyError: string;
    search: string;
    bricks: string;
    bricksHint: string;
    save: string;
    cancel: string;
    rows: Array<string>;
  }
> = {
  en: {
    name: "Agent name",
    hint: "Shown in traces and approvals.",
    date: "Due date",
    pickDate: "Pick a date",
    key: "API key",
    keyError: "That key is too short.",
    search: "Search…",
    bricks: "Bricks",
    bricksHint: "One look, shared",
    save: "Save",
    cancel: "Cancel",
    rows: ["General", "Members", "Billing", "Integrations", "Webhooks", "Audit log"],
  },
  ar: {
    name: "اسم الوكيل",
    hint: "يظهر في سجلات التتبّع وطلبات الموافقة.",
    date: "تاريخ الاستحقاق",
    pickDate: "اختر تاريخًا",
    key: "مفتاح API",
    keyError: "هذا المفتاح قصير جدًا.",
    search: "بحث…",
    bricks: "اللبنات",
    bricksHint: "مظهر واحد مشترك",
    save: "حفظ",
    cancel: "إلغاء",
    rows: ["عام", "الأعضاء", "الفوترة", "التكاملات", "الخطافات", "سجل التدقيق"],
  },
};

const glyph = "size-4 shrink-0 text-muted-foreground";

export default function FieldDemo({
  variant,
  locale = "en",
  playground,
}: {
  variant?: string;
  locale?: DemoLocale;
  playground?: PlaygroundValues;
}) {
  const text = copy[locale];
  const search = (
    <FieldTrigger
      empty
      icon={<MagnifyingGlass weight="fill" aria-hidden="true" className={glyph} />}
    >
      {text.search}
    </FieldTrigger>
  );

  if (variant === "Bricks") {
    return (
      <Shell className="max-w-md">
        <ShellHeader title={text.bricks} subtitle={text.bricksHint} />
        <Panel className="flex flex-col gap-3 p-4">
          {search}
          <TextField aria-label={text.name} placeholder={text.name} />
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" size="md">
              {text.save}
            </Button>
            <Button variant="raised" size="md">
              {text.cancel}
            </Button>
          </div>
          <ScrollArea
            label={text.bricks}
            className="h-36"
            contentClassName="px-1.5 py-1.5"
          >
            {text.rows.map((row, index) => (
              <ListRow key={row} icon={Gear} current={index === 0}>
                {row}
              </ListRow>
            ))}
          </ScrollArea>
        </Panel>
      </Shell>
    );
  }

  const mainError = pgText(playground, "error", "");
  return (
    <div className="flex w-full max-w-sm flex-col gap-3">
      <Field
        label={pgText(playground, "label", "") || text.name}
        description={pgText(playground, "description", "") || text.hint}
        error={mainError || undefined}
      >
        {(ids) => (
          <input
            {...ids}
            disabled={pgBoolean(playground, "disabled", false)}
            className={fieldClasses({
              size: pgText(playground, "size", "md") === "sm" ? "sm" : "md",
            })}
          />
        )}
      </Field>
      <Field label={text.date}>
        {(ids) => (
          <FieldTrigger
            {...ids}
            empty
            icon={<CalendarBlank weight="fill" aria-hidden="true" className={glyph} />}
            trailing={
              <CaretDown weight="bold" aria-hidden="true" className={`me-2 ${glyph}`} />
            }
          >
            {text.pickDate}
          </FieldTrigger>
        )}
      </Field>
      <Field label={text.key} error={text.keyError}>
        {(ids) => <input {...ids} defaultValue="sk-12" className={fieldClasses()} />}
      </Field>
      {search}
    </div>
  );
}
