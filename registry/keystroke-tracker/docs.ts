import type { ComponentDocs } from "@/lib/docs/types";

export const docs: ComponentDocs = {
  usage: `import { KeystrokeTracker } from "@/components/ui/keystroke-tracker";

<KeystrokeTracker />
<KeystrokeTracker position="bottom-center" maxKeys={3} />
<KeystrokeTracker position="inline" className="absolute end-3 bottom-3" />`,
  props: [
    {
      name: "value / defaultValue / onValueChange",
      type: "ReadonlyArray<Keystroke>",
      description:
        "Controlled or uncontrolled keystroke history. Each entry carries combo notation, the primary key, code, repeat flag and timestamp.",
    },
    {
      name: "onKey",
      type: "(keystroke, event) => void",
      description:
        "Called for every observed non-modifier key before the visible history updates. Modifier presses are folded into the chord they modify.",
    },
    {
      name: "maxKeys",
      type: "number",
      default: "4",
      description: "How many recent key presses remain visible.",
    },
    {
      name: "position",
      type: '"bottom-end" | "bottom-center" | "bottom-start" | "inline"',
      default: '"bottom-end"',
      description:
        "Pins the transparent overlay to a viewport corner or edge, or keeps it in normal layout for a container to position.",
    },
    {
      name: "loading",
      type: "boolean",
      default: "false",
      description:
        "Shows transparent key placeholders; when stale keys are present they keep their exact footprint behind skeleton tinting.",
    },
    {
      name: "skeleton",
      type: "{ count?: number }",
      description: "Shape hints for the loading state, including key placeholder count.",
    },
    {
      name: "disabled",
      type: "boolean",
      default: "false",
      description: "Stops listening and dims any visible keys.",
    },
    {
      name: "labels",
      type: "Partial<KeystrokeTrackerLabels>",
      description: "Screen-reader strings, for translating.",
    },
    {
      name: "className",
      type: "string",
      description:
        'Extra classes for the overlay. Use with position="inline" when a container positions it.',
    },
  ],
  types: `type Keystroke = {
  id: string;
  keys: string; // combo notation, e.g. "ctrl+shift+k"
  key: string;
  code: string;
  repeat: boolean;
  at: number;
};

type KeystrokeTrackerSkeletonOptions = {
  count?: number;
};

function comboFromKeyboardEvent(event: KeyboardEvent): string;
function normalizeKey(key: string): string;

function KeystrokeTrail(props: {
  keystrokes: ReadonlyArray<Keystroke>;
  empty?: React.ReactNode;
  size?: "sm" | "md";
  className?: string;
}): JSX.Element;`,
};
