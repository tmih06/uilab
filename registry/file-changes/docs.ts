import type { ComponentDocs } from "@/lib/docs/types";

export const docs: ComponentDocs = {
  usage: `import { useState } from "react";
import { FileChanges, type FileChange } from "@/components/ui/file-changes";

export function ReviewEdits({ changes }: { changes: FileChange[] }) {
  const [applying, setApplying] = useState(false);

  return (
    <FileChanges
      data={changes}
      applying={applying}
      onApply={async (selection) => {
        // selection maps each file id to the hunk ids the user kept
        setApplying(true);
        await workspace.applyHunks(selection);
        setApplying(false);
      }}
      onDiscard={() => workspace.revertAll()}
    />
  );
}

// Pass null while the diff is in flight; keep stale data and set loading
// when refetching. The skeleton keeps the tree and hunk layout — it never
// reads as "no changes".
export function ReviewState({ query }: { query: ChangesQuery }) {
  return (
    <FileChanges
      data={query.data ? toFileChanges(query.data) : null}
      loading={query.isRefetching}
      skeleton={{ count: 4 }}
      onApply={(selection) => workspace.applyHunks(selection)}
    />
  );
}`,
  props: [
    {
      name: "data",
      type: "FileChange[] | null",
      required: true,
      description:
        "Files the agent edited, each with its diff hunks. Every hunk needs an id. Pass null while they load; an empty array is the explicit no-changes state.",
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
        "Shape hints for the loading state; count is the number of file placeholders in the tree or tab row before the real cardinality is known.",
    },
    {
      name: "view",
      type: '"split" | "stacked"',
      default: '"split"',
      description:
        "Split puts a folder tree beside the hunks; stacked swaps the tree for a row of file tabs for narrow columns.",
    },
    {
      name: "onApply",
      type: "(selection: HunkSelection) => void",
      required: true,
      description:
        "Called with the hunk ids kept per file. Hunks left out were reverted.",
    },
    {
      name: "onHunkChange",
      type: "(fileId: string, hunkId: string, keep: boolean) => void",
      description: "Called whenever a hunk is switched between Keep and Revert.",
    },
    {
      name: "onDiscard",
      type: "() => void",
      description: "Shows a Discard all button. Throw away every change here.",
    },
    {
      name: "applying",
      type: "boolean",
      default: "false",
      description: "Puts the Apply button in its loading state.",
    },
    {
      name: "selectedId / onSelectedChange",
      type: "string / (fileId: string) => void",
      description: "Control the open file. Leave out to let the component track it.",
    },
    {
      name: "defaultSelectedId",
      type: "string",
      description:
        "File open on first render when uncontrolled. Defaults to the first file.",
    },
    {
      name: "labels",
      type: "Partial<FileChangesLabels>",
      description:
        'Your own UI strings: status names, hunk controls, footer line, buttons and screen-reader text (including `loading`, announced while the skeleton shows), for translating. Right-to-left works under `dir="rtl"`; the diff itself stays left to right.',
    },
    {
      name: "className",
      type: "string",
      description: "Extra classes for the root element.",
    },
  ],
  types: `type FileChange = {
  id: string;
  path: string;
  from?: string; // previous path when renamed
  status: "added" | "modified" | "deleted" | "renamed";
  hunks: DiffHunk[];
};

type DiffHunk = {
  id: string;
  oldStart: number;
  newStart: number;
  lines: { type: "add" | "remove" | "context"; text: string }[];
};

type HunkSelection = Record<string, string[]>; // file id → kept hunk ids`,
};
