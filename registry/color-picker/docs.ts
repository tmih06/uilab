import type { ComponentDocs } from "@/lib/docs/types";

export const docs: ComponentDocs = {
  usage: `import { useState } from "react";
import { ColorPicker } from "@/components/ui/color-picker";

const [color, setColor] = useState("#1f63e6");

<ColorPicker value={color} onValueChange={setColor} />`,
  props: [
    {
      name: "value / onValueChange",
      type: "string / (value: string) => void",
      description:
        "Controlled `#rrggbb` color. The picker accepts `#rgb`, `rgb`, `#rrggbb` or `rrggbb` in its hex field and emits normalized lowercase hex.",
    },
    {
      name: "defaultValue",
      type: "string",
      default: '"#1f63e6"',
      description: "Initial color when uncontrolled.",
    },
    {
      name: "presets",
      type: "string[]",
      default: "8 neutral and accent swatches",
      description:
        "Quick swatches below the HSL controls. Pass an empty array to hide the section.",
    },
    {
      name: "swatchOnly",
      type: "boolean",
      default: "false",
      description: "Compacts the trigger to just the color swatch, for toolbars.",
    },
    {
      name: "side / align",
      type: '"top" | "right" | "bottom" | "left" / "start" | "center" | "end"',
      default: '"bottom" / "center"',
      description: "Popover placement, with collision handling from Popover Panel.",
    },
    {
      name: "triggerLabel",
      type: "ReactNode",
      description: "Visible trigger text; defaults to the current hex value.",
    },
    {
      name: "triggerVariant",
      type: '"primary" | "secondary" | "quiet" | "danger" | "raised"',
      default: '"raised"',
      description: "Button treatment for the trigger.",
    },
    {
      name: "disabled",
      type: "boolean",
      default: "false",
      description: "Disables the trigger.",
    },
    {
      name: "labels",
      type: "Partial<ColorPickerLabels>",
      description:
        "Your own UI strings, for translating. The hue, saturation and lightness sliders remain keyboard-operable.",
    },
    {
      name: "className / panelClassName",
      type: "string",
      description: "Classes for the trigger button or floating panel.",
    },
  ],
};
