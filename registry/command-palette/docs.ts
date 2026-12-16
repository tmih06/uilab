import type { ComponentDocs } from "@/lib/docs/types";

export const docs: ComponentDocs = {
  usage: `import { CommandDialog, CommandPalette, SearchTrigger } from "@/components/ui/command-palette";
import type { CommandPaletteGroup } from "@/components/ui/command-palette";

const groups: CommandPaletteGroup[] = [
  {
    id: "actions",
    label: "Actions",
    count: 2,
    items: [
      { value: "new-file", label: "New file", description: "Blank file in the current folder", icon: FilePlus, shortcut: "mod+n" },
      { value: "copy-path", label: "Copy path", icon: Copy, keywords: ["clipboard"] },
    ],
  },
  {
    id: "preferences",
    label: "Preferences",
    items: [
      { value: "theme", label: "Toggle dark mode", icon: Moon, keywords: ["light", "appearance"] },
      { value: "archive", label: "Archive project", icon: Archive, disabled: true },
    ],
  },
];

// Over the page: the trigger opens it, mod+k presses the trigger from anywhere,
// and choosing a command runs it and closes the dialog.
<CommandDialog
  groups={groups}
  trigger={<SearchTrigger />}
  onAction={(value) => run(value)}
/>

// Or controlled, with your own trigger wiring:
const [open, setOpen] = useState(false);
<SearchTrigger onClick={() => setOpen(true)} />
<CommandDialog groups={groups} open={open} onOpenChange={setOpen} onAction={run} />

// Or inline, growing with its content:
<CommandPalette groups={groups} onAction={run} />`,
  props: [
    {
      name: "groups",
      type: "CommandPaletteGroup[]",
      required: true,
      description:
        "Commands under small labels. Groups whose commands all filter out hide on their own.",
    },
    {
      name: "onAction",
      type: "(value: string) => unknown",
      description:
        "Runs with the chosen command's value — Enter, click, or the command's shortcut. Return a Promise to mark it pending. CommandDialog closes once it runs.",
    },
    {
      name: "trigger",
      type: "ReactElement",
      description:
        "CommandDialog only. Optional element that opens it, usually <SearchTrigger /> — it gets the click wiring, the hotkey and the focus return for free.",
    },
    {
      name: "shortcut",
      type: "string",
      default: '"mod+k"',
      description:
        'CommandDialog: keys that press the trigger from anywhere on the page. SearchTrigger: keys shown as chips and advertised in aria-keyshortcuts; "" hides them.',
    },
    {
      name: "open / onOpenChange",
      type: "boolean / (open: boolean) => void",
      description:
        "CommandDialog only. Optional control of the open state — uncontrolled, it still closes on Esc, the backdrop and a chosen command.",
    },
    {
      name: "filter",
      type: '"fuzzy" | "contains" | "startsWith" | ((item, query) => boolean | number) | false',
      default: '"contains"',
      description:
        "How typing narrows the list. false keeps every command, for results a server already filtered.",
    },
    {
      name: "loop",
      type: "boolean",
      default: "true",
      description: "Whether arrow keys wrap from the last command to the first.",
    },
    {
      name: "autoFocus",
      type: "boolean",
      default: "false",
      description:
        "CommandPalette only. Focus the search field on mount — CommandDialog does this for you; leave it off inline so the palette doesn't steal focus.",
    },
    {
      name: "header / footer",
      type: "ReactNode",
      description:
        "Extra rows between the search field and the list (like filter pills), and below the list (like keyboard hints).",
    },
    {
      name: "onQueryChange",
      type: "(query: string) => void",
      description:
        "Runs on every search text change, so hosts can report or pre-filter results themselves.",
    },
    {
      name: "labels",
      type: "Partial<CommandDialogLabels>",
      description:
        "Your own UI strings (input name, placeholder, empty message, dialog title), for translating.",
    },
    {
      name: "className",
      type: "string",
      description:
        "Merged onto the trigger button, the palette root, or the dialog's floating shell.",
    },
  ],
  types: `type CommandPaletteItem = {
  value: string;        // passed to onAction
  label: string;        // shown and searched
  description?: string; // one muted line under the label
  badge?: string;       // short pill at the row end, like "Soon"
  current?: boolean;    // the row the reader is already on
  keywords?: string[];  // extra search terms
  icon?: Icon;          // Phosphor, rendered filled
  shortcut?: string;    // "mod+p" — runs it while the palette is open
  disabled?: boolean;
};

type CommandPaletteGroup = {
  id: string;
  label: string;
  count?: number; // shown next to the label
  items: CommandPaletteItem[];
};

type CommandPaletteLabels = { input: string; placeholder: string; empty: string };
type CommandDialogLabels = CommandPaletteLabels & { title: string };
type SearchTriggerLabels = { search: string };`,
};
