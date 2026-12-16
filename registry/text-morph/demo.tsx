"use client";

import { useEffect, useState } from "react";
import type { DemoLocale } from "@/components/docs/demo";
import { Button } from "@/components/ui/action-button";
import { TextMorph } from "@/components/ui/text-morph";
import type { PlaygroundValues } from "@/lib/playground";
import { pgNumber, pgText } from "@/lib/playground";

const usd = (n: number) => `$${n.toFixed(2)}`;

const copy: Record<
  DemoLocale,
  {
    states: Array<string>;
    statusCaption: string;
    nextStatus: string;
    spent: string;
    addCharge: string;
  }
> = {
  en: {
    states: ["Saving draft", "Saved", "Syncing changes", "Synced"],
    statusCaption: "workspace status",
    nextStatus: "Next status",
    spent: "spent this month",
    addCharge: "Add charge",
  },
  ar: {
    states: ["جارٍ حفظ المسودة", "تم الحفظ", "جارٍ مزامنة التغييرات", "تمت المزامنة"],
    statusCaption: "حالة مساحة العمل",
    nextStatus: "الحالة التالية",
    spent: "أُنفق هذا الشهر",
    addCharge: "إضافة دفعة",
  },
};

export default function TextMorphDemo({
  variant,
  autoplay = true,
  locale = "en",
  playground,
}: {
  variant?: string;
  autoplay?: boolean;
  locale?: DemoLocale;
  playground?: PlaygroundValues;
}) {
  const text = copy[locale];
  const [n, setN] = useState(0);
  // The panel and the demo's own buttons both drive the values: local state
  // for the panel's amount and text, adjusted during render when they
  // change; without a playground the values derive from `n` as before.
  const [amount, setAmount] = useState(pgNumber(playground, "amount", 125.2));
  const [status, setStatus] = useState(pgText(playground, "text", "") || text.states[0]);
  const panelAmount = playground?.amount;
  const panelText = playground?.text;
  const [lastPanel, setLastPanel] = useState({ panelAmount, panelText });
  if (panelAmount !== lastPanel.panelAmount || panelText !== lastPanel.panelText) {
    setLastPanel({ panelAmount, panelText });
    if (typeof panelAmount === "number") {
      setAmount(panelAmount);
    }
    setStatus((typeof panelText === "string" ? panelText : "") || text.states[0]);
  }
  useEffect(() => {
    if (!autoplay) {
      return;
    }
    const timer = setInterval(() => setN((v) => v + 1), 1400);
    return () => clearInterval(timer);
  }, [autoplay]);
  const shownAmount = playground ? amount : 125.2 + n * 3.87;
  const shownStatus = playground ? status : text.states[n % text.states.length];
  const advance = () => {
    setN((v) => v + 1);
    setAmount((value) => value + 3.87);
    setStatus(text.states[(n + 1) % text.states.length]);
  };

  if (variant === "Currency") {
    return (
      <div className="flex flex-col items-center gap-3">
        <div className="flex flex-col items-center gap-1">
          <TextMorph
            value={shownAmount}
            format={usd}
            className="text-4xl font-medium tracking-tight"
          />
          <span className="text-[0.8125rem] text-muted-foreground">{text.spent}</span>
        </div>
        <Button size="sm" onClick={advance}>
          {text.addCharge}
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="flex flex-col items-center gap-1">
        <TextMorph value={shownStatus} className="text-4xl font-medium tracking-tight" />
        <span className="text-[0.8125rem] text-muted-foreground">
          {text.statusCaption}
        </span>
      </div>
      <Button size="sm" onClick={advance}>
        {text.nextStatus}
      </Button>
    </div>
  );
}
