"use client";

import { useId } from "react";
import type { DemoLocale } from "@/components/docs/demo";
import { TableOfContents } from "./table-of-contents";
import type { TableOfContentsLabels } from "./table-of-contents";

/** Keeps an attribute or API name in reading order inside RTL text. */
const ltr = (text: string) => `⁦${text}⁩`;

const sectionKeys = ["overview", "usage", "accessibility", "api"] as const;

const copy: Record<
  DemoLocale,
  {
    sections: Array<{ title: string; body: string }>;
    labels?: Partial<TableOfContentsLabels>;
  }
> = {
  en: {
    sections: [
      {
        title: "Overview",
        body: "A compact map of the sections on a long documentation page.",
      },
      {
        title: "Usage",
        body: "Place it beside the article and pass heading ids in document order.",
      },
      {
        title: "Accessibility",
        body: "The current section link is exposed with aria-current location.",
      },
      {
        title: "API",
        body: "Items, labels and className keep the component deliberately small.",
      },
    ],
  },
  he: {
    sections: [
      {
        title: "סקירה",
        body: "מפה קצרה של הקטעים בעמוד תיעוד ארוך.",
      },
      {
        title: "שימוש",
        body: "מציבים אותו ליד המאמר ומעבירים את מזהי הכותרות לפי הסדר.",
      },
      {
        title: "נגישות",
        body: `קישור הקטע הנוכחי מסומן עם ${ltr("aria-current")}.`,
      },
      {
        title: "ממשק",
        body: `הרכיב מקבל פריטים, תוויות ו־${ltr("className")} בלבד.`,
      },
    ],
    labels: { title: "בעמוד הזה", navigation: "תוכן העמוד" },
  },
  ar: {
    sections: [
      {
        title: "نظرة عامة",
        body: "خريطة مختصرة لأقسام صفحة توثيق طويلة.",
      },
      {
        title: "الاستخدام",
        body: "ضعه بجانب المقال ومرّر معرّفات العناوين بترتيب الصفحة.",
      },
      {
        title: "إمكانية الوصول",
        body: `يُعرَّف رابط القسم الحالي بخاصية ${ltr("aria-current")}.`,
      },
      {
        title: "الواجهة",
        body: `يتلقى المكوّن العناصر والتسميات و${ltr("className")} فقط.`,
      },
    ],
    labels: { title: "في هذه الصفحة", navigation: "محتوى الصفحة" },
  },
};

export default function TableOfContentsDemo({ locale = "en" }: { locale?: DemoLocale }) {
  const text = copy[locale];
  const baseId = useId().replaceAll(":", "");
  const ids = sectionKeys.map((key) => `toc-demo-${baseId}-${key}`);
  const items = text.sections.map((section, index) => ({
    id: ids[index],
    title: section.title,
  }));

  return (
    <div className="flex h-56 w-full max-w-md items-start gap-4">
      <div className="h-full min-w-0 flex-1 overflow-y-auto rounded-xl bg-foreground/[0.04] p-3">
        {text.sections.map((section, index) => (
          <section
            key={ids[index]}
            aria-labelledby={ids[index]}
            className="pb-16 last:pb-24"
          >
            <h3 id={ids[index]} className="scroll-mt-20 text-[0.8125rem] font-medium">
              {section.title}
            </h3>
            <p className="mt-1.5 text-xs leading-5 text-muted-foreground">
              {section.body}
            </p>
          </section>
        ))}
      </div>
      <TableOfContents items={items} labels={text.labels} className="w-32 shrink-0" />
    </div>
  );
}
