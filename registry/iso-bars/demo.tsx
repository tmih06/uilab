"use client";

import type { DemoLocale } from "@/components/docs/demo";
import { IsoBars } from "./iso-bars";
import type { IsoBarsLabels, IsoSeries } from "./iso-bars";

// Seeded noise so the server and the client draw the same chart.
function rng(seed: number) {
  return () => {
    seed = (seed * 16_807) % 2_147_483_647;
    return seed / 2_147_483_647;
  };
}

const series = (
  id: string,
  label: string,
  count: number,
  shape: (i: number, noise: number) => number,
  seed: number,
): IsoSeries => {
  const next = rng(seed);
  return {
    id,
    label,
    values: Array.from({ length: count }, (_, i) => Math.round(shape(i, next()))),
  };
};

const sum = (list: Array<IsoSeries>) =>
  list.reduce((n, s) => n + s.values.reduce((m, v) => m + v, 0), 0);

const compact = (n: number) =>
  n >= 1_000_000
    ? `${+(n / 1_000_000).toFixed(1)}M`
    : n >= 1000
      ? `${+(n / 1000).toFixed(1)}k`
      : `${n}`;

// Tokens: two weeks of a support agent, quieter on weekends, with a model
// rollout on day 9 that briefly spiked failures.
const days = [
  "Oct 23",
  "Oct 24",
  "Oct 25",
  "Oct 26",
  "Oct 27",
  "Oct 28",
  "Oct 29",
  "Oct 30",
  "Oct 31",
  "Nov 1",
  "Nov 2",
  "Nov 3",
  "Nov 4",
  "Nov 5",
];
const weekday = (i: number) => ([2, 3, 9, 10].includes(i) ? 0.55 : 1) * (1 + i * 0.025);
const tokens = [
  series("input", "Input", 14, (i, r) => weekday(i) * (520_000 + r * 90_000), 3),
  series(
    "cached",
    "Cached",
    14,
    (i, r) => weekday(i) * (380_000 + i * 14_000 + r * 60_000),
    5,
  ),
  series("output", "Output", 14, (i, r) => weekday(i) * (210_000 + r * 50_000), 7),
  series(
    "reasoning",
    "Reasoning",
    14,
    (i, r) => weekday(i) * (i >= 8 ? 260_000 : 120_000) * (0.85 + r * 0.3),
    9,
  ),
];
const failed = [
  series(
    "failed",
    "Failed",
    14,
    (i, r) => weekday(i) * (i === 8 ? 150_000 : 26_000 + r * 22_000),
    11,
  ),
  series(
    "retried",
    "Retried",
    14,
    (i, r) => weekday(i) * (i === 8 ? 210_000 : 48_000 + r * 30_000),
    13,
  ),
];

// Pipeline: invoices through an extraction pipeline, by how they were cleared,
// with rework and scrap in front.
const weeks = [
  "Aug 18",
  "Aug 25",
  "Sep 1",
  "Sep 8",
  "Sep 15",
  "Sep 22",
  "Sep 29",
  "Oct 6",
  "Oct 13",
  "Oct 20",
];
const docs = [
  series("auto", "Auto-approved", 10, (i, r) => 620 + i * 48 + r * 90, 17),
  series("reviewed", "Human-reviewed", 10, (i, r) => 340 - i * 12 + r * 60, 19),
  series("escalated", "Escalated", 10, (i, r) => 70 + r * 40, 23),
];
const rework = [
  series("rework", "Rework", 10, (i, r) => (i === 5 ? 184 : 60 + r * 50), 29),
  series("scrap", "Scrap", 10, (i, r) => 14 + r * 22, 31),
];

/** Keeps a Latin name in reading order inside RTL text. */
const ltr = (text: string) => `⁦${text}⁩`;

/** Agent names stay Latin; Hebrew and Arabic show the RTL layout. */
const copy: Record<
  DemoLocale,
  {
    intl: string;
    /** Series labels by id; missing ids keep their English label. */
    names: Record<string, string>;
    tokens: {
      title: string;
      subtitle: string;
      caption: string;
      flag: (p: string) => string;
    };
    pipeline: {
      title: string;
      subtitle: string;
      caption: string;
      flag: (p: string) => string;
    };
    strings?: Partial<IsoBarsLabels>;
  }
> = {
  en: {
    intl: "en-US",
    names: {},
    tokens: {
      title: "Daily tokens",
      subtitle: "support-agent · last 14 days",
      caption: "tokens",
      flag: (p) => `failed ${p}`,
    },
    pipeline: {
      title: "Invoices processed",
      subtitle: "Extraction pipeline · last 10 weeks",
      caption: "docs",
      flag: (p) => `scrap ${p}`,
    },
  },
  he: {
    intl: "he-IL",
    names: {
      input: "קלט",
      cached: "מהמטמון",
      output: "פלט",
      reasoning: "חשיבה",
      failed: "נכשלו",
      retried: "נוסו שוב",
      auto: "אושרו אוטומטית",
      reviewed: "נבדקו ידנית",
      escalated: "הוסלמו",
      rework: "תיקון",
      scrap: "נפסלו",
    },
    tokens: {
      title: "טוקנים ביום",
      subtitle: `${ltr("support-agent")} · 14 הימים האחרונים`,
      caption: "טוקנים",
      flag: (p) => `נכשלו ${p}`,
    },
    pipeline: {
      title: "חשבוניות שעובדו",
      subtitle: "תהליך חילוץ · 10 השבועות האחרונים",
      caption: "מסמכים",
      flag: (p) => `נפסלו ${p}`,
    },
    strings: {
      loading: "טוען את תרשים הטוקנים",
      total: "סה״כ",
      period: "תקופה",
      instructions: (title) =>
        `${title}. חיצים ימינה ושמאלה עוברים בין התקופות, למעלה ולמטה בין השורות.`,
      summary: (title, series, from, to, highest) =>
        `${title}: ${series.join(", ")} מ־${from} עד ${to}${highest ? `, השיא ב־${highest}` : ""}`,
      reading: (period, row, values) =>
        `${period}, שורה ${row === "back" ? "אחורית" : "קדמית"}: ${values}`,
    },
  },
  ar: {
    intl: "ar",
    names: {
      input: "الإدخال",
      cached: "من الذاكرة المؤقتة",
      output: "الإخراج",
      reasoning: "الاستدلال",
      failed: "فاشلة",
      retried: "أُعيدت",
      auto: "موافقة تلقائية",
      reviewed: "مراجعة بشرية",
      escalated: "مُصعَّدة",
      rework: "إعادة معالجة",
      scrap: "مرفوضة",
    },
    tokens: {
      title: "الرموز اليومية",
      subtitle: `${ltr("support-agent")} · آخر 14 يومًا`,
      caption: "رمز",
      flag: (p) => `فشل ${p}`,
    },
    pipeline: {
      title: "الفواتير المعالَجة",
      subtitle: "مسار الاستخراج · آخر 10 أسابيع",
      caption: "مستند",
      flag: (p) => `مرفوض ${p}`,
    },
    strings: {
      loading: "جارٍ تحميل مخطط الرموز",
      total: "الإجمالي",
      period: "الفترة",
      instructions: (title) =>
        `${title}. استخدم السهمين الأيمن والأيسر للتنقل بين الفترات، والأعلى والأسفل للتبديل بين الصفين.`,
      summary: (title, series, from, to, highest) =>
        `${title}: ${series.join("، ")} من ${from} إلى ${to}${highest ? `، والأعلى ${highest}` : ""}`,
      reading: (period, row, values) =>
        `${period}، الصف ${row === "back" ? "الخلفي" : "الأمامي"}: ${values}`,
    },
  },
};

/** Day labels from the English ones ("Oct 23"), in the demo's language. */
const localDays = (labels: Array<string>, intl: string) =>
  labels.map((label) =>
    new Date(`${label}, 2026 12:00`).toLocaleDateString(intl, {
      month: "short",
      day: "numeric",
    }),
  );

export default function IsoBarsDemo(props: {
  variant?: string;
  autoplay?: boolean;
  locale?: DemoLocale;
}) {
  if (props.variant === "Skeleton") {
    return <IsoBarsSkeletonDemo {...props} />;
  }
  return <IsoBarsLiveDemo {...props} />;
}

function IsoBarsSkeletonDemo({ locale = "en" }: { locale?: DemoLocale }) {
  const text = copy[locale];
  return (
    <IsoBars
      title={text.tokens.title}
      subtitle={text.tokens.subtitle}
      labels={null}
      back={null}
      front={null}
      aside={null}
      loading
      skeleton={{ count: 14 }}
      strings={text.strings}
    />
  );
}

function IsoBarsLiveDemo({
  variant = "Tokens",
  locale = "en",
}: {
  variant?: string;
  autoplay?: boolean;
  locale?: DemoLocale;
}) {
  const text = copy[locale];
  const named = (list: Array<IsoSeries>) =>
    list.map((s) => ({ ...s, label: text.names[s.id] ?? s.label }));
  const dates = (labels: Array<string>) =>
    locale === "en" ? labels : localDays(labels, text.intl);
  const percent = (value: number) => {
    const p = `${(value * 100).toFixed(1)}%`;
    return locale === "en" ? p : ltr(p);
  };

  if (variant === "Pipeline") {
    const done = sum(docs);
    const scrap = sum(rework.slice(1));
    return (
      <IsoBars
        title={text.pipeline.title}
        subtitle={text.pipeline.subtitle}
        labels={dates(weeks)}
        back={named(docs)}
        front={named(rework)}
        aside={{
          value: done.toLocaleString(text.intl),
          caption: text.pipeline.caption,
          flag: text.pipeline.flag(percent(scrap / done)),
          tone: "negative",
        }}
        format={(v) => v.toLocaleString(text.intl)}
        strings={text.strings}
      />
    );
  }

  const used = sum(tokens);
  const lost = sum(failed.slice(0, 1));
  return (
    <IsoBars
      title={text.tokens.title}
      subtitle={text.tokens.subtitle}
      labels={dates(days)}
      back={named(tokens)}
      front={named(failed)}
      aside={{
        value: compact(used),
        caption: text.tokens.caption,
        flag: text.tokens.flag(percent(lost / used)),
        tone: "warning",
      }}
      strings={text.strings}
    />
  );
}
