"use client";

import { useState } from "react";
import { Segmented } from "@/components/ui/segmented-control";
import type { DemoLocale } from "@/components/docs/demo";
import type { PlaygroundValues } from "@/lib/playground";
import { pgBoolean, pgText } from "@/lib/playground";

const copy: Record<
  DemoLocale,
  {
    mode: string;
    modes: [ask: string, plan: string, act: string];
    period: string;
    week: string;
    month: string;
    metric: string;
    time: string;
    tokens: string;
    cost: string;
    calls: string;
  }
> = {
  en: {
    mode: "Mode",
    modes: ["Ask", "Plan", "Act"],
    period: "Period",
    week: "Week",
    month: "Month",
    metric: "Metric",
    time: "Time",
    tokens: "Tokens",
    cost: "Cost",
    calls: "Calls",
  },
  ar: {
    mode: "الوضع",
    modes: ["سؤال", "تخطيط", "تنفيذ"],
    period: "الفترة",
    week: "أسبوع",
    month: "شهر",
    metric: "المقياس",
    time: "الوقت",
    tokens: "الرموز",
    cost: "التكلفة",
    calls: "الاستدعاءات",
  },
};

export default function SegmentedControlDemo({
  variant,
  locale = "en",
  playground,
}: {
  variant?: string;
  locale?: DemoLocale;
  playground?: PlaygroundValues;
}) {
  const text = copy[locale];
  // The panel and clicking the demo itself both drive the selection: local
  // state in the demo, adjusted during render when the panel value changes.
  const [selected, setSelected] = useState(pgText(playground, "selected", "plan"));
  const panelSelected = playground?.selected;
  const [lastPanel, setLastPanel] = useState(panelSelected);
  if (panelSelected !== lastPanel) {
    setLastPanel(panelSelected);
    if (typeof panelSelected === "string") {
      setSelected(panelSelected);
    }
  }
  const size = pgText(playground, "size", "sm") === "md" ? "md" : "sm";
  if (variant === "Sizes") {
    return (
      <div className="flex flex-col items-center gap-3">
        <Segmented
          label={text.period}
          size={size}
          options={[
            { value: "week", label: text.week },
            { value: "month", label: text.month },
          ]}
        />
        <Segmented
          label={text.metric}
          size="md"
          options={[
            { value: "time", label: text.time },
            { value: "tokens", label: text.tokens },
            { value: "cost", label: text.cost },
            { value: "calls", label: text.calls, disabled: true },
          ]}
        />
      </div>
    );
  }
  const [ask, plan, act] = text.modes;
  return (
    <Segmented
      label={text.mode}
      size={size}
      options={[
        { value: "ask", label: ask },
        { value: "plan", label: plan },
        {
          value: "act",
          label: act,
          disabled: pgBoolean(playground, "actDisabled", false),
        },
      ]}
      value={selected}
      onValueChange={setSelected}
    />
  );
}
