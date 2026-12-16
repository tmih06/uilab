"use client";

import { useState } from "react";
import type { DemoLocale } from "@/components/docs/demo";
import { Checkbox, Radio, RadioGroup, Switch } from "@/components/ui/choice-controls";
import { Panel, Shell } from "@/components/ui/surface";
import type { PlaygroundValues } from "@/lib/playground";
import { pgBoolean, pgText } from "@/lib/playground";

const copy: Record<
  DemoLocale,
  {
    web: string;
    webHint: string;
    remember: string;
    effort: string;
    low: string;
    lowHint: string;
    medium: string;
    high: string;
    highHint: string;
    off: string;
    on: string;
    disabled: string;
    unchecked: string;
    checked: string;
    mixed: string;
    size: string;
    small: string;
    large: string;
  }
> = {
  en: {
    web: "Web search",
    webHint: "Let the agent browse while it answers",
    remember: "Remember this choice",
    effort: "Reasoning effort",
    low: "Low",
    lowHint: "Fastest answers",
    medium: "Medium",
    high: "High",
    highHint: "Thinks longer on hard tasks",
    off: "Off",
    on: "On",
    disabled: "Disabled",
    unchecked: "Unchecked",
    checked: "Checked",
    mixed: "Mixed",
    size: "Size",
    small: "Small",
    large: "Large",
  },
  ar: {
    web: "البحث على الويب",
    webHint: "يتصفّح الوكيل الويب أثناء الإجابة",
    remember: "تذكّر هذا الاختيار",
    effort: "مستوى التفكير",
    low: "منخفض",
    lowHint: "أسرع الإجابات",
    medium: "متوسط",
    high: "مرتفع",
    highHint: "يفكّر وقتًا أطول في المهام الصعبة",
    off: "متوقف",
    on: "يعمل",
    disabled: "معطّل",
    unchecked: "غير محدد",
    checked: "محدد",
    mixed: "محدد جزئيًا",
    size: "الحجم",
    small: "صغير",
    large: "كبير",
  },
};

const checkboxFromState = (state: string): boolean | "mixed" =>
  state === "mixed" ? "mixed" : state === "checked";

const radioFromSize = (value: string) =>
  value === "s" ? "low" : value === "l" ? "high" : "medium";

export default function ChoiceControlsDemo({
  variant,
  locale = "en",
  playground,
}: {
  variant?: string;
  locale?: DemoLocale;
  playground?: PlaygroundValues;
}) {
  const text = copy[locale];
  // The panel and clicking the demo itself both drive these: local state,
  // adjusted during render when a panel value changes. Without a playground
  // the fallbacks keep the demo exactly as it was.
  const [switchOn, setSwitchOn] = useState(pgBoolean(playground, "switchChecked", true));
  const [checkbox, setCheckbox] = useState<boolean | "mixed">(
    checkboxFromState(pgText(playground, "checkboxState", "checked")),
  );
  const [radio, setRadio] = useState(pgText(playground, "radioValue", "medium"));
  const panelSwitch = playground?.switchChecked;
  const panelCheckbox = playground?.checkboxState;
  const panelRadio = playground?.radioValue;
  const [lastPanel, setLastPanel] = useState({ panelSwitch, panelCheckbox, panelRadio });
  if (
    panelSwitch !== lastPanel.panelSwitch ||
    panelCheckbox !== lastPanel.panelCheckbox ||
    panelRadio !== lastPanel.panelRadio
  ) {
    setLastPanel({ panelSwitch, panelCheckbox, panelRadio });
    if (typeof panelSwitch === "boolean") {
      setSwitchOn(panelSwitch);
    }
    if (typeof panelCheckbox === "string") {
      setCheckbox(checkboxFromState(panelCheckbox));
    }
    if (typeof panelRadio === "string") {
      setRadio(panelRadio);
    }
  }

  if (variant === "With labels") {
    return (
      <Shell className="max-w-sm">
        <Panel className="flex flex-col gap-4 p-4">
          <Switch
            label={text.web}
            description={text.webHint}
            checked={switchOn}
            disabled={pgBoolean(playground, "switchDisabled", false)}
            onCheckedChange={setSwitchOn}
          />
          <Checkbox
            label={text.remember}
            checked={checkbox}
            onCheckedChange={setCheckbox}
          />
          <RadioGroup label={text.effort} value={radio} onValueChange={setRadio}>
            <Radio value="low" label={text.low} description={text.lowHint} />
            <Radio value="medium" label={text.medium} />
            <Radio value="high" label={text.high} description={text.highHint} />
          </RadioGroup>
        </Panel>
      </Shell>
    );
  }

  return (
    <div className="flex flex-col items-center gap-6">
      <div className="flex items-center gap-4">
        <Switch
          aria-label={text.off}
          checked={playground ? switchOn : undefined}
          defaultChecked={playground ? undefined : false}
          disabled={pgBoolean(playground, "switchDisabled", false)}
          onCheckedChange={setSwitchOn}
        />
        <Switch aria-label={text.on} defaultChecked />
        <Switch aria-label={text.disabled} disabled defaultChecked />
      </div>
      <div className="flex items-center gap-4">
        <Checkbox
          aria-label={text.unchecked}
          checked={playground ? checkbox : undefined}
          defaultChecked={playground ? undefined : false}
          onCheckedChange={setCheckbox}
        />
        <Checkbox aria-label={text.checked} defaultChecked />
        <Checkbox aria-label={text.mixed} defaultChecked="mixed" />
        <Checkbox aria-label={text.disabled} disabled />
      </div>
      <RadioGroup
        label={text.size}
        value={radio === "low" ? "s" : radio === "high" ? "l" : "m"}
        onValueChange={(value) => setRadio(radioFromSize(value))}
        className="flex-row gap-4"
      >
        <Radio value="s" aria-label={text.small} />
        <Radio value="m" aria-label={text.medium} />
        <Radio value="l" aria-label={text.large} />
      </RadioGroup>
    </div>
  );
}
