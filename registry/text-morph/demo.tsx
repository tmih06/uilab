"use client";

import { useEffect, useState } from "react";
import type { DemoLocale } from "@/components/docs/demo";
import { Button } from "@/components/ui/action-button";
import { TextMorph } from "@/components/ui/text-morph";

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
}: {
  variant?: string;
  autoplay?: boolean;
  locale?: DemoLocale;
}) {
  const text = copy[locale];
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!autoplay) {
      return;
    }
    const timer = setInterval(() => setN((v) => v + 1), 1400);
    return () => clearInterval(timer);
  }, [autoplay]);

  if (variant === "Currency") {
    return (
      <div className="flex flex-col items-center gap-3">
        <div className="flex flex-col items-center gap-1">
          <TextMorph
            value={125.2 + n * 3.87}
            format={usd}
            className="text-4xl font-medium tracking-tight"
          />
          <span className="text-[0.8125rem] text-muted-foreground">{text.spent}</span>
        </div>
        <Button size="sm" onClick={() => setN((v) => v + 1)}>
          {text.addCharge}
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="flex flex-col items-center gap-1">
        <TextMorph
          value={text.states[n % text.states.length]}
          className="text-4xl font-medium tracking-tight"
        />
        <span className="text-[0.8125rem] text-muted-foreground">
          {text.statusCaption}
        </span>
      </div>
      <Button size="sm" onClick={() => setN((v) => v + 1)}>
        {text.nextStatus}
      </Button>
    </div>
  );
}
