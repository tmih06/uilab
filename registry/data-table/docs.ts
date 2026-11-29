import type { ComponentDocs } from "@/lib/docs/types";

export const docs: ComponentDocs = {
  usage: `import {
  DataTable,
  DefinitionTable,
  type DataColumn,
  type DefinitionColumn,
} from "@/components/ui/data-table";

const columns: DataColumn<Customer>[] = [
  { key: "name", label: "Customer", sortable: true },
  { key: "mrr", label: "MRR", align: "right", sortable: true, format: (v) => \`$\${v}\` },
];

// Render a table when a tool returns rows.
export function CustomersAnswer({ rows }: { rows: Customer[] }) {
  return (
    <DataTable
      title="Top customers by MRR"
      data={rows}
      columns={columns}
      selectable
      actions={(ids) => <Button onClick={() => agent.followUp(ids)}>Draft follow-up</Button>}
    />
  );
}

// Pass null before rows arrive; keep stale rows and set loading when
// refetching. The loading state never shows the no-match empty state.
export function CustomersState({ query }: { query: CustomersQuery }) {
  return (
    <DataTable
      title="Top customers by MRR"
      data={query.data?.rows ?? null}
      loading={query.isRefetching}
      skeleton={{ count: 6 }}
      columns={columns}
    />
  );
}

// A static reference table keeps the shell, scroll panel and semantic table,
// without search, sorting or pagination chrome.
type PropRow = {
  name: string;
  type: string;
  default?: string;
  required?: boolean;
  description: string;
};

const propColumns: DefinitionColumn<PropRow>[] = [
  {
    key: "name",
    label: "Prop",
    mono: true,
    nowrap: true,
    isRequired: (row) => row.required === true,
  },
  { key: "type", label: "Type", mono: true, small: true, muted: true },
  { key: "default", label: "Default", mono: true, small: true, muted: true },
  { key: "description", label: "Description", muted: true },
];

export function PropsReference({ rows }: { rows: PropRow[] }) {
  return (
    <DefinitionTable rows={rows} columns={propColumns} caption="DataTable props" />
  );
}`,
  props: [
    {
      name: "data",
      type: "R[] | null",
      required: true,
      description:
        "Rows. Each needs a unique `id`; other fields are strings, numbers or null. Pass null while they load.",
    },
    {
      name: "loading",
      type: "boolean",
      default: "false",
      description:
        "Force the layout-preserving skeleton while refetching, even when stale rows are available.",
    },
    {
      name: "skeleton",
      type: "{ count?: number }",
      description:
        "Shape hints for the loading state; count is the number of row placeholders on the first page.",
    },
    {
      name: "columns",
      type: "DataColumn<R>[]",
      required: true,
      description: "Column order, labels, alignment, display format and which ones sort.",
    },
    {
      name: "title",
      type: "string",
      required: true,
      description: "Header title and table caption.",
    },
    {
      name: "subtitle",
      type: "string",
      description: "Replaces the default row count under the title.",
    },
    { name: "pageSize", type: "number", default: "6", description: "Rows per page." },
    {
      name: "searchable",
      type: "boolean",
      default: "true",
      description: "Shows the filter field above the table.",
    },
    {
      name: "selectable",
      type: "boolean",
      default: "false",
      description: "Adds row checkboxes and a bulk action bar.",
    },
    {
      name: "selected",
      type: "string[]",
      description: "Controlled selection by row id.",
    },
    {
      name: "onSelectedChange",
      type: "(ids: string[]) => void",
      description: "Called when the selection changes.",
    },
    {
      name: "actions",
      type: "(ids: string[]) => ReactNode",
      description: "Buttons in the bulk bar for the selected rows.",
    },
    {
      name: "onRowClick",
      type: "(row: R) => void",
      description: "Makes rows clickable.",
    },
    {
      name: "labels",
      type: "Partial<DataTableLabels>",
      description:
        'Your own UI strings (loading announcement, Filter rows, selected, Previous page…), for translating. Right-to-left works under `dir="rtl"`.',
    },
    {
      name: "className",
      type: "string",
      description: "Extra classes for the root element.",
    },
    {
      name: "DefinitionTable.rows",
      type: "R[]",
      required: true,
      description: "Static documentation rows in display order.",
    },
    {
      name: "DefinitionTable.columns",
      type: "DefinitionColumn<R>[]",
      required: true,
      description:
        "Column order, headings and cell presentation. These are static definitions, not DataTable columns.",
    },
    {
      name: "DefinitionTable.caption",
      type: "ReactNode",
      description:
        "Accessible table caption, visually hidden so the reference layout stays compact.",
    },
    {
      name: "DefinitionTable.labels",
      type: "Partial<DefinitionTableLabels>",
      description:
        "UI strings for translating the table; currently the required-marker text.",
    },
    {
      name: "DefinitionTable.getRowKey",
      type: "(row: R, index: number) => React.Key",
      description: "React key override when the first column is not a unique primitive.",
    },
    {
      name: "DefinitionTable.className",
      type: "string",
      description: "Extra classes for the static table shell.",
    },
  ],
  types: `type DataRow = { id: string } & Record<string, string | number | null>;

type DataColumn<R> = {
  key: keyof R & string;
  label: string;
  align?: "left" | "right"; // right-aligned columns use tabular mono figures (end side in RTL)
  format?: (value, row: R) => ReactNode; // sort, filter and CSV use the raw value
  sortable?: boolean; // click cycles descending → ascending → off
  width?: string;
  priority?: 1 | 2 | 3; // 1 always, 2 hidden below a 28rem table, 3 below 36rem
};

type DefinitionColumn<R extends object = object> = {
  key: keyof R & string;
  label: string;
  align?: "start" | "end"; // logical alignment
  mono?: boolean; // identifiers/types: 0.8125rem monospace
  small?: boolean; // dense metadata: 0.75rem
  muted?: boolean;
  nowrap?: boolean;
  width?: string;
  format?: (value: R[keyof R & string], row: R) => ReactNode;
  isRequired?: (row: R) => boolean; // appends an accessible asterisk in this column
};

type DefinitionTableLabels = {
  required: string; // screen-reader text after the required asterisk
};

type DefinitionTableProps<R extends object = object> = {
  rows: R[];
  columns: DefinitionColumn<R>[];
  caption?: ReactNode; // semantic caption, visually hidden
  labels?: Partial<DefinitionTableLabels>;
  getRowKey?: (row: R, index: number) => React.Key;
  className?: string;
};`,
};
