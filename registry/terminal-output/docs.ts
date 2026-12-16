import type { ComponentDocs } from "@/lib/docs/types";

export const docs: ComponentDocs = {
  usage: `import { TerminalOutput, type TerminalRun } from "@/components/ui/terminal-output";

export function CommandOutput({ run }: { run: TerminalRun }) {
  // Append lines as the sandbox streams them:
  // { text: chunk, stream: "stdout" | "stderr" }
  return (
    <TerminalOutput
      data={run}
      onStop={() => sandbox.kill(run.command)}
      onCopy={(text) => analytics.track("terminal_copied", { bytes: text.length })}
    />
  );
}

// Pass null while the run is in flight; keep stale output and set loading when
// refetching so the terminal keeps its footprint.
export function CommandOutputState({ query }: { query: RunQuery }) {
  return (
    <TerminalOutput
      data={query.data ? toTerminalRun(query.data) : null}
      loading={query.isRefetching}
      skeleton={{ count: 7 }}
    />
  );
}`,
  props: [
    {
      name: "data",
      type: "TerminalRun | null",
      required: true,
      description:
        "The command, its output lines and status. While running, the header counts up on its own. Pass null while the first payload loads.",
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
      default: "{ count: 7 }",
      description:
        "Shape hints for the loading state; count is the number of output line placeholders.",
    },
    {
      name: "onStop",
      type: "() => void",
      description: "Shows a Stop button while the command runs. Kill the process here.",
    },
    {
      name: "onCopy",
      type: "(text: string) => void",
      description: "Called with the full output after it is copied to the clipboard.",
    },
    {
      name: "maxHeight",
      type: "number",
      default: "280",
      description:
        "Height in px after which the output scrolls. Scrolling up pauses auto-follow and shows Jump to latest.",
    },
    {
      name: "labels",
      type: "Partial<TerminalOutputLabels>",
      description:
        'Your own UI strings: loading, status, line count, buttons and screen-reader text, for translating. Right-to-left works under `dir="rtl"`; the command and output stay left to right.',
    },
    {
      name: "className",
      type: "string",
      description: "Extra classes for the root section.",
    },
  ],
  types: `type TerminalRun = {
  command: string;
  cwd?: string;
  lines: TerminalLine[];
  status: "running" | "success" | "failed";
  exitCode?: number;
  durationMs?: number; // final duration
};

type TerminalLine = {
  text: string;
  stream?: "stdout" | "stderr" | "info"; // stderr is tinted and marked
};`,
};
