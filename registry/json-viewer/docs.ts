import type { ComponentDocs } from "@/lib/docs/types";

export const docs: ComponentDocs = {
  usage: `import { JsonViewer } from "@/components/ui/json-viewer";

export function ToolResult({ call }: { call: { name: string; result: unknown } }) {
  return (
    <JsonViewer
      title={call.name}
      data={call.result as JsonValue}
      defaultDepth={1}
      onCopy={(kind, text) => toast(kind === "path" ? \`Copied \${text}\` : "Value copied")}
    />
  );
}

// Pass null while the tool call is running; the tree lines load as blank,
// nested placeholders — never anything that reads as copyable JSON.
export function ToolResultState({ query }: { query: ToolQuery }) {
  return (
    <JsonViewer
      title={query.name}
      data={query.data ?? null}
      loading={query.isRefetching}
      skeleton={{ count: 9 }}
    />
  );
}`,
  props: [
    {
      name: "data",
      type: "JsonValue | null",
      required: true,
      description:
        'Any JSON-serializable value. Pass null while the result loads — a top-level JSON null now means "not loaded", so wrap it, e.g. `{ value: null }`.',
    },
    {
      name: "loading",
      type: "boolean",
      default: "false",
      description:
        "Force the layout-preserving skeleton while refetching, even when stale data is available.",
    },
    {
      name: "skeleton",
      type: "{ count?: number }",
      description:
        "Shape hints for the loading state; count is the number of tree line placeholders.",
    },
    {
      name: "title",
      type: "string",
      default: '"Output"',
      description: "Header title and root label.",
    },
    {
      name: "view",
      type: '"tree" | "raw"',
      default: '"tree"',
      description:
        "Collapsible tree with search, or pretty-printed JSON with a copy button.",
    },
    {
      name: "defaultDepth",
      type: "number",
      default: "1",
      description: "Levels open on first render. Search opens every ancestor of a match.",
    },
    {
      name: "onCopy",
      type: '(kind: "path" | "value", text: string) => void',
      description:
        "Called after copying — clicking a key copies its path ($.items[2].price), the row button copies its value.",
    },
    {
      name: "labels",
      type: "Partial<JsonViewerLabels>",
      description:
        'Your own UI strings (Expand all, Copy JSON, the keyboard hint, the loading announcement…), for translating. Right-to-left works under `dir="rtl"`; the JSON stays left to right.',
    },
    { name: "className", type: "string", description: "Extra classes for the shell." },
  ],
  types: `type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

// Keyboard: ↑ ↓ move, → opens or steps in, ← closes or steps out, Enter toggles or copies.`,
};
