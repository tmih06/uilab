import type { ComponentDocs } from "@/lib/docs/types";

export const docs: ComponentDocs = {
  usage: `import { KeystrokeTracker } from "@/components/ui/keystroke-tracker";

<KeystrokeTracker />
<KeystrokeTracker capture="window" maxKeys={10} />
<KeystrokeTracker loading />`,
  props: [
    {
      name: "capture",
      type: '"self" | "window"',
      default: '"self"',
      description:
        "Where keys are observed: while the pad has focus, or anywhere on the page. Window capture is observational and does not intercept input.",
    },
    {
      name: "value / defaultValue / onValueChange",
      type: "ReadonlyArray<Keystroke>",
      description:
        "Controlled or uncontrolled keystroke history. Each entry carries combo notation, the primary key, code, repeat flag and timestamp.",
    },
    {
      name: "onKey",
      type: "(keystroke, event) => void",
      description: "Called for every observed key before the visible history updates.",
    },
    {
      name: "maxKeys",
      type: "number",
      default: "8",
      description: "How many recent keys remain visible.",
    },
    {
      name: "loading",
      type: "boolean",
      default: "false",
      description:
        "Shows loading placeholders; when stale keys are present they keep their footprint behind skeleton tinting.",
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
      description: "Stops listening and removes the pad from keyboard focus.",
    },
    {
      name: "labels",
      type: "Partial<KeystrokeTrackerLabels>",
      description: "Visible and screen-reader strings, for translating.",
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
