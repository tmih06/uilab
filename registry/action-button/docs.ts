import type { ComponentDocs } from "@/lib/docs/types";

export const docs: ComponentDocs = {
  usage: `import { Check, Trash } from "@phosphor-icons/react";
import { Button, CopyButton, IconButton } from "@/components/ui/action-button";

<Button variant="primary" icon={Check} iconWeight="bold" onClick={approve}>
  Approve
</Button>
<Button variant="secondary" loading={saving}>Save</Button>
<Button variant="raised">Open</Button>
<IconButton icon={Trash} label="Delete" variant="danger" onClick={remove} />
<CopyButton value={command} />
<CopyButton value={usage} label="Usage" />`,
  props: [
    {
      name: "variant",
      type: '"primary" | "secondary" | "quiet" | "danger" | "raised"',
      default: '"secondary"',
      description:
        "Primary is a flat neutral pill that inverts the theme; use one per view. Raised is a flat surface-raised control.",
    },
    {
      name: "size",
      type: '"xs" | "sm" | "md"',
      default: '"sm"',
      description: "Height 32px or 36px.",
    },
    { name: "icon", type: "Icon", description: "Leading Phosphor icon." },
    {
      name: "iconWeight",
      type: '"fill" | "bold"',
      default: '"fill"',
      description: "Use bold for line glyphs like check, x and arrows.",
    },
    {
      name: "loading",
      type: "boolean",
      default: "false",
      description: "Swaps the icon for a spinner and disables the button.",
    },
    {
      name: "IconButton.label",
      type: "string",
      required: true,
      description:
        "Accessible name of an icon-only button; also its native title unless `tooltip` is set.",
    },
    {
      name: "IconButton.tooltip",
      type: "ReactNode | true",
      description:
        "Shows our Tooltip instead of the native title. `true` reuses the label. Wrapping an IconButton in Tooltip also drops the title.",
    },
    {
      name: "IconButton.tooltipSide / tooltipAlign",
      type: '"top" | "bottom" / "start" | "center" | "end"',
      default: '"top" / "center"',
      description: "Where the tooltip sits relative to the button.",
    },
    {
      name: "CopyButton.value",
      type: "string",
      required: true,
      description: "Text written to the clipboard.",
    },
    {
      name: "CopyButton.label",
      type: "string",
      description:
        "Visible label. With it the button is a pill; without it, a compact icon button.",
    },
    {
      name: "CopyButton.labels",
      type: "Partial<CopyButtonLabels>",
      description:
        "Copy, copy-with-label and copied strings. Copied shows a check for 1.6s; clipboard failure leaves the button unchanged.",
    },
    {
      name: "buttonClasses",
      type: "(options?: { variant?: ButtonVariant; size?: ButtonSize; iconOnly?: boolean }) => string",
      description:
        "Reusable class recipe for button-like links and other anchor-based primitives.",
    },
    {
      name: "Pressable",
      type: "<button> & { press?: boolean }",
      description:
        "A button with no shape of its own, for cards, rows, cells and chart marks. Brings the press, transition and disabled look; `press={false}` drops the scale.",
    },
    {
      name: "ToggleButton",
      type: '<button> & { pressed: boolean; variant?: "tint" | "strong" }',
      description:
        "A pill that stays pressed: `tint` for what is shown, such as a legend entry, `strong` for a choice being made.",
    },
  ],
  types: `type CopyButtonLabels = {
  copy: string;
  copyValue: (label: string) => string;
  copied: string;
};`,
};
