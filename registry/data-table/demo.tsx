"use client";

import { Envelope, Export } from "@phosphor-icons/react";
import { Button } from "@/components/ui/action-button";
import { StatusPill } from "@/components/ui/status-pill";
import type { DemoLocale } from "@/components/docs/demo";
import { useMockRun } from "@/registry/use-mock-run/use-mock-run";
import type { MockStep } from "@/registry/use-mock-run/use-mock-run";
import { DataTable, DefinitionTable } from "./data-table";
import type { DataColumn, DataRow, DefinitionColumn } from "./data-table";

type Customer = DataRow & {
  name: string;
  plan: string;
  seats: number;
  mrr: number;
  growth: number;
  health: string;
};

const customers: Array<Customer> = [
  {
    id: "c1",
    name: "Northwind Labs",
    plan: "Enterprise",
    seats: 420,
    mrr: 18_400,
    growth: 12.4,
    health: "Healthy",
  },
  {
    id: "c2",
    name: "Halcyon Health",
    plan: "Enterprise",
    seats: 310,
    mrr: 14_950,
    growth: 8.1,
    health: "Healthy",
  },
  {
    id: "c3",
    name: "Brightline Freight",
    plan: "Team",
    seats: 188,
    mrr: 9020,
    growth: -3.2,
    health: "At risk",
  },
  {
    id: "c4",
    name: "Copperleaf Studio",
    plan: "Team",
    seats: 96,
    mrr: 4610,
    growth: 21.7,
    health: "Healthy",
  },
  {
    id: "c5",
    name: "Ostrava Robotics",
    plan: "Enterprise",
    seats: 240,
    mrr: 12_300,
    growth: 4.9,
    health: "Watch",
  },
  {
    id: "c6",
    name: "Pinecrest Schools",
    plan: "Pro",
    seats: 64,
    mrr: 2880,
    growth: 15.3,
    health: "Healthy",
  },
  {
    id: "c7",
    name: "Meridian Legal",
    plan: "Team",
    seats: 120,
    mrr: 5760,
    growth: -8.6,
    health: "At risk",
  },
  {
    id: "c8",
    name: "Saltmarsh Coffee",
    plan: "Pro",
    seats: 22,
    mrr: 990,
    growth: 2.2,
    health: "Healthy",
  },
  {
    id: "c9",
    name: "Quarry & Co",
    plan: "Team",
    seats: 140,
    mrr: 6720,
    growth: 6.4,
    health: "Watch",
  },
];

const tone = { Healthy: "positive", Watch: "warning", "At risk": "negative" } as const;

/** `tone` and the translated labels are total over the health values, so key
 * membership validates them; anything else falls back to neutral. */
const isHealth = (key: string): key is keyof typeof tone => key in tone;

type Copy = {
  title: string;
  columns: Record<"name" | "plan" | "seats" | "mrr" | "growth" | "health", string>;
  health: Record<keyof typeof tone, string>;
  exportLabel: string;
  draft: string;
};

/** Customer and plan names stay as they are; Arabic shows the RTL layout. */
const copy: Record<DemoLocale, Copy> = {
  en: {
    title: "Top customers by MRR",
    columns: {
      name: "Customer",
      plan: "Plan",
      seats: "Seats",
      mrr: "MRR",
      growth: "30d",
      health: "Health",
    },
    health: { Healthy: "Healthy", Watch: "Watch", "At risk": "At risk" },
    exportLabel: "Export",
    draft: "Draft follow-up",
  },
  ar: {
    title: "أكبر العملاء حسب الإيراد الشهري",
    columns: {
      name: "العميل",
      plan: "الباقة",
      seats: "المقاعد",
      mrr: "الإيراد الشهري",
      growth: "30 يومًا",
      health: "الحالة",
    },
    health: { Healthy: "جيدة", Watch: "تحت المراقبة", "At risk": "معرّض للخطر" },
    exportLabel: "تصدير",
    draft: "صياغة متابعة",
  },
};

const columnsFor = (text: Copy): Array<DataColumn<Customer>> => [
  { key: "name", label: text.columns.name, sortable: true },
  { key: "plan", label: text.columns.plan, sortable: true, priority: 2 },
  { key: "seats", label: text.columns.seats, align: "right", sortable: true },
  {
    key: "mrr",
    label: text.columns.mrr,
    align: "right",
    sortable: true,
    priority: 1,
    format: (v) => `$${Number(v).toLocaleString("en-US")}`,
  },
  {
    key: "growth",
    label: text.columns.growth,
    align: "right",
    sortable: true,
    format: (v) => `${Number(v) > 0 ? "+" : ""}${v}%`,
  },
  {
    key: "health",
    label: text.columns.health,
    format: (v) => {
      const key = String(v);
      const health = isHealth(key) ? key : undefined;
      return (
        <StatusPill size="sm" tone={health ? tone[health] : "neutral"}>
          {health ? text.health[health] : key}
        </StatusPill>
      );
    },
  },
];

// The convenient documentation shape: rows stay plain objects, while the column
// definitions own presentation and decide where a required marker belongs.
type PropRow = {
  name: string;
  type: string;
  default?: string;
  required?: boolean;
  description: string;
};

type PropRowKey = "data" | "columns" | "title" | "pageSize" | "labels";

const propRows = (description: Record<PropRowKey, string>): Array<PropRow> => [
  {
    name: "data",
    type: "R[] | null",
    required: true,
    description: description.data,
  },
  {
    name: "columns",
    type: "DataColumn<R>[]",
    required: true,
    description: description.columns,
  },
  {
    name: "title",
    type: "string",
    required: true,
    description: description.title,
  },
  {
    name: "pageSize",
    type: "number",
    default: "6",
    description: description.pageSize,
  },
  {
    name: "labels",
    type: "Partial<DataTableLabels>",
    description: description.labels,
  },
];

type DefinitionCopy = {
  caption: string;
  columns: Record<"name" | "type" | "default" | "description", string>;
  required: string;
  rows: Array<PropRow>;
};

const definitionCopy: Record<DemoLocale, DefinitionCopy> = {
  en: {
    caption: "DataTable props",
    columns: {
      name: "Prop",
      type: "Type",
      default: "Default",
      description: "Description",
    },
    required: "required",
    rows: propRows({
      data: "Rows. Pass null while they load.",
      columns: "Column order, labels, alignment, format and sorting.",
      title: "Header title and accessible table caption.",
      pageSize: "Rows per page.",
      labels: "Overrides the interface strings.",
    }),
  },
  ar: {
    caption: "خصائص DataTable",
    columns: {
      name: "الخاصية",
      type: "النوع",
      default: "الافتراضي",
      description: "الوصف",
    },
    required: "مطلوب",
    rows: propRows({
      data: "الصفوف. مرّر null أثناء التحميل.",
      columns: "ترتيب الأعمدة وتسمياتها ومحاذاتها وتنسيقها وفرزها.",
      title: "عنوان الترويسة والتسمية التوضيحية للجدول.",
      pageSize: "عدد الصفوف في الصفحة.",
      labels: "يستبدل سلاسل الواجهة.",
    }),
  },
};

const definitionColumnsFor = (text: DefinitionCopy): Array<DefinitionColumn<PropRow>> => [
  {
    key: "name",
    label: text.columns.name,
    mono: true,
    nowrap: true,
    isRequired: (row) => row.required === true,
  },
  { key: "type", label: text.columns.type, mono: true, small: true, muted: true },
  { key: "default", label: text.columns.default, mono: true, small: true, muted: true },
  { key: "description", label: text.columns.description, muted: true },
];

// Selectable demo picks the two at-risk accounts, as an agent would before a follow-up.
const pick: Array<MockStep<Array<string>>> = [
  { delay: 1400, apply: () => ["c3"] },
  { delay: 700, apply: (s) => [...s, "c7"] },
];

export default function DataTableDemo(props: {
  variant?: string;
  autoplay?: boolean;
  locale?: DemoLocale;
}) {
  if (props.variant === "Skeleton") {
    return <DataTableSkeletonDemo {...props} />;
  }
  if (props.variant === "Definitions") {
    return <DefinitionTableDemo {...props} />;
  }
  return <DataTableLiveDemo {...props} />;
}

function DefinitionTableDemo({ locale = "en" }: { locale?: DemoLocale }) {
  const text = definitionCopy[locale];
  return (
    <DefinitionTable
      rows={text.rows}
      columns={definitionColumnsFor(text)}
      caption={text.caption}
      labels={{ required: text.required }}
      className="max-w-2xl"
    />
  );
}

function DataTableSkeletonDemo({ locale = "en" }: { locale?: DemoLocale }) {
  const text = copy[locale];
  return (
    <DataTable
      title={text.title}
      data={null}
      loading
      skeleton={{ count: 6 }}
      columns={columnsFor(text)}
      selectable
    />
  );
}

function DataTableLiveDemo({
  variant = "Table",
  autoplay = true,
  locale = "en",
}: {
  variant?: string;
  autoplay?: boolean;
  locale?: DemoLocale;
}) {
  const text = copy[locale];
  const selectable = variant === "Selectable";
  const { state, setState } = useMockRun<Array<string>>([], selectable ? pick : [], {
    autoplay,
  });

  return (
    <DataTable
      title={text.title}
      data={customers}
      columns={columnsFor(text)}
      selectable={selectable}
      selected={state}
      onSelectedChange={setState}
      actions={() => (
        <>
          <Button size="sm" icon={Export}>
            {text.exportLabel}
          </Button>
          <Button size="sm" variant="primary" icon={Envelope}>
            {text.draft}
          </Button>
        </>
      )}
    />
  );
}
