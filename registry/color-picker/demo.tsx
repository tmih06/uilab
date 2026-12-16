"use client";

import { useState } from "react";
import type { DemoLocale } from "@/components/docs/demo";
import { ColorPicker } from "@/components/ui/color-picker";

const copy: Record<DemoLocale, { chosen: string }> = {
  en: { chosen: "Accent color" },
  ar: { chosen: "لون التمييز" },
};

export default function ColorPickerDemo({
  variant,
  locale = "en",
}: {
  variant?: string;
  locale?: DemoLocale;
}) {
  const text = copy[locale];
  const [color, setColor] = useState("#1f63e6");

  if (variant === "Swatch") {
    return <ColorPicker swatchOnly value={color} onValueChange={setColor} />;
  }

  if (variant === "Custom presets") {
    return (
      <ColorPicker
        value={color}
        onValueChange={setColor}
        presets={["#0f766e", "#84cc16", "#f97316", "#dc2626"]}
      />
    );
  }

  return (
    <div className="flex flex-col items-center gap-3">
      <ColorPicker value={color} onValueChange={setColor} />
      <div className="flex h-8 items-center gap-2 rounded-full bg-tint-faint px-3 text-xs text-muted-foreground">
        <span
          aria-hidden="true"
          className="size-3.5 rounded-full shadow-[inset_0_0_0_1px_rgb(0_0_0/0.16)]"
          style={{ backgroundColor: color }}
        />
        <span>{text.chosen}</span>
        <span className="font-mono text-foreground uppercase">{color}</span>
      </div>
    </div>
  );
}
