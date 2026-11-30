"use client";

import type { DemoLocale } from "@/components/docs/demo";
import { ScrollArea } from "./scroll-area";

const copy: Record<DemoLocale, { label: string; lines: Array<string> }> = {
  en: {
    label: "Release notes",
    lines: [
      "Faster cold starts for background agents.",
      "Approvals now show the full tool input.",
      "The trace view remembers your zoom level.",
      "Fixed a scroll jump while streaming.",
      "Keyboard shortcuts work inside dialogs.",
      "Exports include the model and effort.",
      "Search matches memory tags.",
      "Quieter retries on flaky connections.",
    ],
  },
  ar: {
    label: "ملاحظات الإصدار",
    lines: [
      "بدء أسرع للوكلاء في الخلفية.",
      "تعرض الموافقات الآن مدخلات الأداة كاملة.",
      "يتذكر عرض التتبّع مستوى التكبير.",
      "إصلاح قفزة التمرير أثناء البث.",
      "تعمل اختصارات المفاتيح داخل الحوارات.",
      "يتضمن التصدير النموذج ومستوى الجهد.",
      "يطابق البحث وسوم الذاكرة.",
      "إعادة محاولة أهدأ عند ضعف الاتصال.",
    ],
  },
};

export default function ScrollAreaDemo({ locale = "en" }: { locale?: DemoLocale }) {
  const text = copy[locale];
  return (
    <ScrollArea label={text.label} className="h-48 w-full max-w-sm">
      <ul className="flex flex-col gap-3 text-[0.8125rem] text-muted-foreground">
        {text.lines.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
    </ScrollArea>
  );
}
