"use client";

import type { ReactNode } from "react";
import type { DemoLocale } from "@/components/docs/demo";
import { useMockRun, wait } from "@/registry/use-mock-run/use-mock-run";
import type { MockStep } from "@/registry/use-mock-run/use-mock-run";
import { ResponseFeedback, emptyFeedback } from "./response-feedback";
import type { Feedback } from "./response-feedback";

const code = (text: string) => (
  <code
    dir="ltr"
    className="rounded-md bg-foreground/[0.06] px-1 font-mono text-[0.85em]"
  >
    {text}
  </code>
);

/** The same answer and feedback in each demo language; Arabic shows the RTL layout. */
const copy: Record<
  DemoLocale,
  {
    answer: ReactNode;
    /** Inaccurate, Not helpful, Too long, Unsafe, Other. */
    reasons: [string, string, string, string, string];
    note: string;
  }
> = {
  en: {
    answer: (
      <>
        Cache resized images by content hash in{" "}
        <code className="rounded-md bg-foreground/[0.06] px-1 font-mono text-[0.85em]">
          .pressd/cache
        </code>
        . On each build, hash the source and the resize options; if the key exists, copy
        the cached output instead of running sharp again.
      </>
    ),
    reasons: ["Inaccurate", "Not helpful", "Too long", "Unsafe", "Other"],
    note: "It skipped the Vercel cache folder",
  },
  ar: {
    answer: (
      <>
        خزّن الصور المصغّرة مؤقتًا حسب بصمة المحتوى في {code(".pressd/cache")}. في كل عملية
        بناء، احسب بصمة الملف الأصلي وخيارات التصغير؛ وإن وُجد المفتاح، انسخ الناتج المخزّن
        بدل تشغيل sharp من جديد.
      </>
    ),
    reasons: ["غير دقيقة", "غير مفيدة", "طويلة جدًا", "غير آمنة", "أخرى"],
    note: "تجاهلت مجلد التخزين المؤقت في Vercel",
  },
};

/** Types the note one character at a time, starting `from` ms after the last step. */
const typeNote = (note: string, from: number): Array<MockStep<Feedback>> =>
  Array.from(note, (_, i) => ({
    delay: i === 0 ? from : 45,
    apply: (s: Feedback) => ({ ...s, note: note.slice(0, i + 1) }),
  }));

const inline = (reasons: Array<string>, note: string): Array<MockStep<Feedback>> => [
  { delay: 1400, apply: () => ({ ...emptyFeedback, rating: "down", status: "open" }) },
  { delay: 900, apply: (s) => ({ ...s, reasons: [reasons[0]] }) },
  { delay: 600, apply: (s) => ({ ...s, reasons: [...s.reasons, reasons[1]] }) },
  ...typeNote(note, 700),
  wait(700),
  { delay: 0, apply: (s) => ({ ...s, status: "sent" }) },
];

const detailed = (reasons: Array<string>, note: string): Array<MockStep<Feedback>> => [
  { delay: 1200, apply: (s) => ({ ...s, rating: 2 }) },
  { delay: 800, apply: (s) => ({ ...s, reasons: [reasons[0]] }) },
  { delay: 600, apply: (s) => ({ ...s, reasons: [...s.reasons, reasons[2]] }) },
  ...typeNote(note, 700),
  wait(700),
  { delay: 0, apply: (s) => ({ ...s, status: "sent" }) },
];

export default function ResponseFeedbackDemo({
  variant,
  autoplay = true,
  locale = "en",
}: {
  variant?: string;
  autoplay?: boolean;
  locale?: DemoLocale;
}) {
  const text = copy[locale];
  const isDetailed = variant === "Detailed";
  const { state, setState } = useMockRun<Feedback>(
    emptyFeedback,
    (isDetailed ? detailed : inline)(text.reasons, text.note),
    { autoplay },
  );

  const feedback = (
    <ResponseFeedback
      value={state}
      onValueChange={setState}
      onCopy={() => {}}
      onRegenerate={() => {}}
      variant={isDetailed ? "detailed" : "inline"}
      reasons={locale === "en" ? undefined : text.reasons}
    />
  );

  if (isDetailed) {
    return feedback;
  }

  return (
    <div className="w-full max-w-xl">
      <p className="mb-2 text-[0.9375rem] leading-relaxed">{text.answer}</p>
      {feedback}
    </div>
  );
}
